import { describe, expect, it } from "vitest";
import { parseSourceUrl } from "./sourceUrl";

describe("parseSourceUrl", () => {
  it("accepts a website and names it after the host", () => {
    expect(parseSourceUrl("www.khmer24.com/jobs")).toEqual({ ok: true, value: { kind: "html", name: "khmer24.com", url: "https://www.khmer24.com/jobs" } });
  });

  it("recognises Telegram channels in both link styles", () => {
    const expected = { ok: true, value: { kind: "telegram_channel", name: "@jobs_kh", url: "https://t.me/jobs_kh" } };
    expect(parseSourceUrl("t.me/jobs_kh")).toEqual(expected);
    expect(parseSourceUrl("https://t.me/s/jobs_kh")).toEqual(expected);
  });

  it.each(["", "not a link", "http://localhost:3000", "http://192.168.1.10/jobs", "https://t.me"])("rejects %j", (input) => {
    expect(parseSourceUrl(input).ok).toBe(false);
  });
});
