import { expect, it } from "vitest";
import { htmlToPlainText } from "./htmlToPlainText";

it("keeps paragraphs, line breaks and bullets", () => {
  const html = "<p>Duties</p><ul><li>Build APIs</li><li>Fix &amp; test bugs</li></ul>Line one<br>Line two";
  expect(htmlToPlainText(html)).toBe("Duties\n• Build APIs\n• Fix & test bugs\nLine one\nLine two");
});
