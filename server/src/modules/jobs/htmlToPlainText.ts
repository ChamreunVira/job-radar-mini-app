import * as cheerio from "cheerio";

/** Turns an HTML fragment into readable plain text, keeping line breaks and list bullets. */
export function htmlToPlainText(html: string): string {
  const withLineBreaks = html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<\/(p|div|li|h[1-6])>/gi, "$&\n");

  const text = cheerio.load(`<body>${withLineBreaks}</body>`)("body").text();

  return text
    .split("\n")
    .map((line) => line.trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
