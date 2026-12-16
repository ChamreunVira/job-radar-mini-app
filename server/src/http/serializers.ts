import type { Job } from "../types";
import { parseJobDescription } from "../modules/jobs/parseJobDescription";

/** Shapes what the Mini App receives. Keeping this in one place makes API changes easy to see. */
export function toJobSummary(job: Job, isSaved: boolean) {
  return {
    id: job.id,
    title: job.title,
    company: job.company,
    location: job.location,
    level: job.level,
    category: job.category,
    tags: job.tags,
    sourceName: job.sourceName,
    publishedAt: (job.postedAt ?? job.scrapedAt).toISOString(),
    isSaved,
  };
}

export function toJobDetail(job: Job, isSaved: boolean) {
  return {
    ...toJobSummary(job, isSaved),
    originalUrl: job.url,
    sections: parseJobDescription(job.description),
    source: { name: job.sourceName, status: job.sourceStatus, lastScanAt: job.sourceLastScanAt?.toISOString() ?? null },
  };
}
