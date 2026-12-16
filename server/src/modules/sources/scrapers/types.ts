/** What every scraper returns, whatever website it reads. */
export interface ScrapedJob {
  url: string;
  title: string;
  company?: string;
  location?: string;
  postedAt?: Date;
  description?: string;
}

/**
 * To support a new kind of source, write a class that implements this interface
 * and register it in `createScraper.ts`. Nothing else in the project needs to change.
 */
export interface SourceScraper {
  /** Reads the listing page and returns every job it can find. Throws when it finds none. */
  scrapeListing(): Promise<ScrapedJob[]>;
  /** Optional second step: loads one job's own page to get the full text. */
  fetchDescription?(url: string): Promise<string | null>;
}
