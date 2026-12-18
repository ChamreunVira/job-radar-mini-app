import { assertPathAllowed } from "./httpClient";
import { isIP } from "node:net";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const USER_AGENT = "JobAlertBot/1.0 (student project; respects robots.txt)";
const NAVIGATION_TIMEOUT_MS = 25_000;
const SELECTOR_TIMEOUT_MS = 15_000;

type InterceptedRequest = {
  method(): string;
  resourceType(): string;
  url(): string;
  abort(): Promise<void>;
  continue(): Promise<void>;
};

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
  // Resolve from the backend's runtime directory. Production runs versioned code under
  // releases/ while its production dependencies live at the deployment root.
  const requireFromRuntime = createRequire(`${process.cwd()}/package.json`);
  const chromiumEntry = pathToFileURL(requireFromRuntime.resolve("@sparticuz/chromium")).href;
  const puppeteerEntry = pathToFileURL(requireFromRuntime.resolve("puppeteer-core")).href;
  const [{ default: chromium }, { default: puppeteer }] = await Promise.all([
    import(chromiumEntry),
    import(puppeteerEntry),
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
    page.on("request", (request: InterceptedRequest) => {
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
