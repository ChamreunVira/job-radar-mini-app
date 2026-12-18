import { assertPathAllowed } from "./httpClient";
import { isIP } from "node:net";

const USER_AGENT = "JobAlertBot/1.0 (student project; respects robots.txt)";
const NAVIGATION_TIMEOUT_MS = 25_000;
const SELECTOR_TIMEOUT_MS = 15_000;

function isPrivateHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) return true;
  const version = isIP(host);
  if (version === 4) {
    const [a, b] = host.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 198 && (b === 18 || b === 19));
  }
  if (version === 6) {
    if (host.startsWith("::ffff:")) return isPrivateHostname(host.slice(7));
    return host === "::" || host === "::1" || host.startsWith("fc") || host.startsWith("fd") ||
      /^fe[89ab]/.test(host) || host.startsWith("ff");
  }
  return false;
}

/** Loads JavaScript-rendered pages for sites whose listing cards are absent from raw HTML. */
export async function fetchRenderedPage(url: string, waitForSelector: string): Promise<string> {
  await assertPathAllowed(url);
  const [{ default: chromium }, { default: puppeteer }] = await Promise.all([
    import("@sparticuz/chromium"),
    import("puppeteer-core"),
  ]);
  const browser = await puppeteer.launch({
    args: await puppeteer.defaultArgs({ args: chromium.args, headless: "shell" }),
    executablePath: await chromium.executablePath(),
    headless: "shell",
  });

  try {
    const page = await browser.newPage();
    await page.setUserAgent(USER_AGENT);
    await page.setRequestInterception(true);
    page.on("request", (request) => {
      void (async () => {
        const resourceType = request.resourceType();
        if (request.method() !== "GET" || ["image", "font", "media"].includes(resourceType)) {
          await request.abort();
          return;
        }
        const requestUrl = new URL(request.url());
        if (!["http:", "https:"].includes(requestUrl.protocol) || isPrivateHostname(requestUrl.hostname)) {
          await request.abort();
          return;
        }
        if (["document", "xhr", "fetch"].includes(resourceType)) {
          await assertPathAllowed(request.url());
        }
        await request.continue();
      })().catch(() => request.abort());
    });
    const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: NAVIGATION_TIMEOUT_MS });
    if (response && !response.ok()) {
      throw new Error(`${new URL(url).origin} answered with status ${response.status()}`);
    }
    await page.waitForSelector(waitForSelector, { timeout: SELECTOR_TIMEOUT_MS });
    return await page.content();
  } finally {
    await browser.close();
  }
}
