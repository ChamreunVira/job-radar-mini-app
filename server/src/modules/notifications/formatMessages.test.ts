import { expect, it } from "vitest";
import { formatDigestMessage, formatJobMessage } from "./formatMessages";

const job = { title: "Dev <Intern> & more", company: "Angkor Pay", location: null, level: "Intern", url: "https://example.com/job?a=1&b=2", sourceName: "Khmer24" } as const;

it("escapes HTML so Telegram accepts the message", () => {
  const message = formatJobMessage(job);
  expect(message).toContain("Dev &lt;Intern&gt; &amp; more");
  expect(message).toContain('href="https://example.com/job?a=1&amp;b=2"');
});

it("pluralises the digest heading", () => {
  expect(formatDigestMessage([job])).toContain("1 new job for you");
  expect(formatDigestMessage([job, job])).toContain("2 new jobs for you");
});
