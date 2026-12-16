import type { SourceKind } from "../../types";

export interface ParsedSourceUrl {
  kind: SourceKind;
  name: string;
  url: string;
}

export type ParseSourceUrlResult = { ok: true; value: ParsedSourceUrl } | { ok: false; error: string };

const PRIVATE_IPV4_PATTERN = /^(10\.|127\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.)/;

/** Blocks addresses that point inside our own network (a basic SSRF guard). */
function isPrivateHostname(hostname: string): boolean {
  return hostname === "localhost" || hostname.endsWith(".local") || hostname.includes(":") || PRIVATE_IPV4_PATTERN.test(hostname);
}

/** Returns the channel name from `t.me/jobs` or `t.me/s/jobs`, or null when there is none. */
export function extractChannelName(url: URL): string | null {
  const [channelName] = url.pathname.split("/").filter((part) => part && part !== "s");
  return channelName ?? null;
}

/** Turns what a person pasted into a validated, normalised source description. */
export function parseSourceUrl(rawValue: string): ParseSourceUrlResult {
  const value = rawValue.trim();
  if (!value) return { ok: false, error: "Paste a link to add a source." };

  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
  } catch {
    return { ok: false, error: "That doesn’t look like a valid link." };
  }
  if (!url.hostname.includes(".") || isPrivateHostname(url.hostname)) {
    return { ok: false, error: "That doesn’t look like a public website." };
  }

  if (url.hostname === "t.me") {
    const channelName = extractChannelName(url);
    if (!channelName) return { ok: false, error: "Add the channel name, for example t.me/jobs_cambodia." };
    return { ok: true, value: { kind: "telegram_channel", name: `@${channelName}`, url: `https://t.me/${channelName}` } };
  }

  return { ok: true, value: { kind: "html", name: url.hostname.replace(/^www\./, ""), url: url.href } };
}
