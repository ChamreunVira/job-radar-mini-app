import * as cheerio from "cheerio";
import { htmlToPlainText } from "../../jobs/htmlToPlainText";
import { extractChannelName } from "../sourceUrl";
import { fetchPage } from "./httpClient";
import type { ScrapedJob, SourceScraper } from "./types";

const MAX_TITLE_LENGTH = 120;

/** Reads the public web preview of a Telegram channel (https://t.me/s/<channel>). No login needed. */
export class TelegramChannelScraper implements SourceScraper {
  constructor(private readonly channelUrl: string) {}

  async scrapeListing(): Promise<ScrapedJob[]> {
    const channelName = extractChannelName(new URL(this.channelUrl));
    if (!channelName) throw new Error("The channel link has no channel name.");

    const $ = cheerio.load(await fetchPage(`https://t.me/s/${channelName}`));
    const jobs: ScrapedJob[] = [];

    $(".tgme_widget_message_wrap").each((_, element) => {
      const post = $(element);
      const textHtml = post.find(".tgme_widget_message_text").first().html();
      const postUrl = post.find("a.tgme_widget_message_date").attr("href");
      if (!textHtml || !postUrl) return;

      const text = htmlToPlainText(textHtml);
      const [firstLine = ""] = text.split("\n");
      const postedAt = post.find("time").attr("datetime");
      jobs.push({
        url: postUrl,
        title: firstLine.slice(0, MAX_TITLE_LENGTH),
        description: text,
        postedAt: postedAt ? new Date(postedAt) : undefined,
      });
    });

    if (jobs.length === 0) {
      throw new Error("No posts found. The channel may be private or have no public preview.");
    }
    return jobs;
  }
}
