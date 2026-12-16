import type { Source } from "../../../types";
import { HtmlListingScraper } from "./htmlListingScraper";
import { TelegramChannelScraper } from "./telegramChannelScraper";
import type { SourceScraper } from "./types";

/** The only place that knows which scraper class belongs to which kind of source. */
export function createScraper(source: Source): SourceScraper {
  switch (source.kind) {
    case "telegram_channel":
      return new TelegramChannelScraper(source.url);
    case "html":
      if (!source.selectors) throw new Error("Needs setup: this website has no CSS selectors yet.");
      return new HtmlListingScraper(source.url, source.selectors);
  }
}
