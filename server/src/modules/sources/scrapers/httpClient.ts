import { isPathAllowed } from "../robots";
import { HOUR_MS } from "../../../lib/time";

const AGENT_NAME = "JobAlertBot";
const USER_AGENT = `${AGENT_NAME}/1.0 (student project; respects robots.txt)`;
const REQUEST_TIMEOUT_MS = 15_000;

export class BlockedByRobotsError extends Error {}

const robotsCache = new Map<string, { text: string; fetchedAt: number }>();

async function loadRobotsTxt(origin: string): Promise<string> {
  const cached = robotsCache.get(origin);
  if (cached && Date.now() - cached.fetchedAt < HOUR_MS) return cached.text;

  let text = "";
  try {
    const response = await fetch(`${origin}/robots.txt`, { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    if (response.ok) text = await response.text();
  } catch {
    // No readable robots.txt means no published restrictions.
  }
  robotsCache.set(origin, { text, fetchedAt: Date.now() });
  return text;
}

/** Checks robots.txt before either an HTTP or browser request. */
export async function assertPathAllowed(url: string): Promise<void> {
  const { origin, pathname, search } = new URL(url);
  if (!isPathAllowed(await loadRobotsTxt(origin), pathname + search, AGENT_NAME)) {
    throw new BlockedByRobotsError(`robots.txt of ${origin} does not allow scanning ${pathname}`);
  }
}

/** Downloads a page politely: identifies itself, obeys robots.txt and never waits forever. */
export async function fetchPage(url: string): Promise<string> {
  await assertPathAllowed(url);
  const response = await fetch(url, { headers: { "User-Agent": USER_AGENT, Accept: "text/html" }, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  if (!response.ok) throw new Error(`${new URL(url).origin} answered with status ${response.status}`);
  return response.text();
}
