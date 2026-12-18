import * as cheerio from 'cheerio';
import type { Cheerio } from 'cheerio';
import type { AnyNode } from 'domhandler';
import type { HtmlSelectors } from '../../../types';
import { htmlToPlainText } from '../../jobs/htmlToPlainText';
import { fetchPage } from './httpClient';
import { fetchRenderedPage } from './browserClient';
import type { ScrapedJob, SourceScraper } from './types';

/**
 * Reads any job listing page using CSS selectors stored in the database.
 * Because the selectors are data, a layout change on a site is fixed by editing the source,
 * not by changing code.
 */
export class HtmlListingScraper implements SourceScraper {
  constructor(
    private readonly listingUrl: string,
    private readonly selectors: HtmlSelectors,
  ) {}

  async scrapeListing(): Promise<ScrapedJob[]> {
    const $ = cheerio.load(await this.fetchHtml(this.listingUrl, this.selectors.listItem));
    const jobs: ScrapedJob[] = [];

    $(this.selectors.listItem).each((_, element) => {
      const item = $(element);
      const title = this.readText(item, this.selectors.title);
      const href = this.findWithin(item, this.selectors.link).attr('href');
      if (!title || !href) return;

      jobs.push({
        url: new URL(href, this.listingUrl).href,
        title,
        company: this.readText(item, this.selectors.company) || undefined,
        location: this.readText(item, this.selectors.location) || undefined,
      });
    });

    if (jobs.length === 0) {
      throw new Error('No jobs found. Check the selectors, or confirm the page includes job listings in its HTML instead of loading them with JavaScript.');
    }
    return jobs;
  }

  async fetchDescription(url: string): Promise<string | null> {
    if (!this.selectors.description) return null;
    const $ = cheerio.load(await this.fetchHtml(url, this.selectors.description));
    const html = $(this.selectors.description).first().html();
    return html ? htmlToPlainText(html) : null;
  }

  private fetchHtml(url: string, waitForSelector: string): Promise<string> {
    return this.selectors.renderJavascript
      ? fetchRenderedPage(url, waitForSelector)
      : fetchPage(url);
  }

  /** Finds a selector inside the item, or the item itself (useful when the item is the link). */
  private findWithin(item: Cheerio<AnyNode>, selector: string): Cheerio<AnyNode> {
    return item.find(selector).addBack(selector).first();
  }

  private readText(item: Cheerio<AnyNode>, selector?: string): string {
    return selector ? this.findWithin(item, selector).text().replace(/\s+/g, ' ').trim() : '';
  }
}
