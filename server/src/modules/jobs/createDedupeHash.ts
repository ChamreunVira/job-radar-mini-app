import { createHash } from "node:crypto";

const normalize = (text: string) => text.toLowerCase().replace(/\s+/g, " ").trim();

/** Same title + company produces the same hash, even when two sites publish the same job. */
export function createDedupeHash(title: string, company: string | null): string {
  return createHash("sha256").update(`${normalize(title)}|${normalize(company ?? "")}`).digest("hex");
}
