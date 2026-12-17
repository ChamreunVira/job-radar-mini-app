import type { Source } from "../../types";
import { toErrorMessage } from "../../lib/errors";
import { sleep } from "../../lib/time";
import { classifyCategory, classifyLevel, extractTags } from "../jobs/classifyJob";
import { createDedupeHash } from "../jobs/createDedupeHash";
import * as jobRepository from "../jobs/jobRepository";
import { createScraper } from "./scrapers/createScraper";
import type { ScrapedJob, SourceScraper } from "./scrapers/types";
import * as sourceRepository from "./sourceRepository";

const PAUSE_BETWEEN_REQUESTS_MS = 1_000; // be polite to the websites
const MAX_NEW_JOBS_PER_SCAN = 30;

function toNewJob(source: Source, scrapedJob: ScrapedJob, description: string | null): jobRepository.NewJob {
  const company = scrapedJob.company ?? null;
  return {
    sourceId: source.id,
    url: scrapedJob.url,
    title: scrapedJob.title,
    company,
    location: scrapedJob.location ?? null,
    level: classifyLevel(scrapedJob.title, description),
    category: classifyCategory(scrapedJob.title),
    tags: extractTags(scrapedJob.title, description),
    description,
    postedAt: scrapedJob.postedAt ?? null,
    dedupeHash: createDedupeHash(scrapedJob.title, company),
  };
}

/** A broken detail page must not fail the whole scan, so errors here only mean "no description". */
async function loadDescription(source: Source, scraper: SourceScraper, scrapedJob: ScrapedJob): Promise<string | null> {
  if (scrapedJob.description) return scrapedJob.description;
  try {
    return (await scraper.fetchDescription?.(scrapedJob.url)) ?? null;
  } catch (error) {
    console.warn(`[scan] ${source.name}: could not load ${scrapedJob.url}: ${toErrorMessage(error)}`);
    return null;
  }
}

export async function scanSource(source: Source): Promise<number> {
  try {
    const scraper = createScraper(source);
    const scrapedJobs = await scraper.scrapeListing();
    const knownUrls = await jobRepository.findKnownUrls(scrapedJobs.map((job) => job.url));
    const unseenJobs = scrapedJobs.filter((job) => !knownUrls.has(job.url)).slice(0, MAX_NEW_JOBS_PER_SCAN);

    let insertedCount = 0;
    for (const scrapedJob of unseenJobs) {
      const description = await loadDescription(source, scraper, scrapedJob);
      if (await jobRepository.insertIfNew(toNewJob(source, scrapedJob, description))) insertedCount += 1;
      if (!scrapedJob.description) await sleep(PAUSE_BETWEEN_REQUESTS_MS);
    }

    await sourceRepository.recordScanSuccess(source.id);
    return insertedCount;
  } catch (error) {
    // The failure is stored on the source, so the Mini App can show "Retrying" instead of silently going stale.
    await sourceRepository.recordScanFailure(source.id, toErrorMessage(error));
    console.warn(`[scan] ${source.name} failed: ${toErrorMessage(error)}`);
    return 0;
  }
}

let activeScan: Promise<void> | undefined;

/** Scheduled and manual scans share one run so they never scrape the same sources concurrently. */
export function scanAllSources(): Promise<void> {
  if (activeScan) return activeScan;

  activeScan = (async () => {
    for (const source of await sourceRepository.listEnabledSources()) {
      const insertedCount = await scanSource(source);
      console.log(`[scan] ${source.name}: ${insertedCount} new jobs`);
      await sleep(PAUSE_BETWEEN_REQUESTS_MS);
    }
  })();

  return activeScan.finally(() => {
    activeScan = undefined;
  });
}
