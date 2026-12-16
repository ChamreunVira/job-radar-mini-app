/** Splits a plain-text job post into the sections people expect: duties, requirements, how to apply, about. */

export type SectionKey = "duties" | "requirements" | "howToApply" | "about" | "other";
export type JobSections = Record<SectionKey, string[]>;

const SECTION_HEADINGS: Record<Exclude<SectionKey, "other" | "about">, string[]> = {
  duties: ["duties", "responsibilities", "duties & responsibilities", "duties and responsibilities", "key responsibilities", "job description", "what you will do"],
  requirements: ["requirements", "job requirements", "qualifications", "skills", "what we are looking for"],
  howToApply: ["how to apply", "contact", "contact us", "apply now"],
};

const MAX_HEADING_LENGTH = 60;
const BULLET_PREFIX = /^[\s\-–•*·▪◦○]+/;

function detectSection(line: string): Exclude<SectionKey, "other"> | null {
  const normalized = line.toLowerCase().replace(/[:：]\s*$/, "").trim();
  if (normalized.length > MAX_HEADING_LENGTH) return null;
  if (normalized.startsWith("about ")) return "about";

  const match = Object.entries(SECTION_HEADINGS).find(([, headings]) => headings.includes(normalized));
  return match ? (match[0] as Exclude<SectionKey, "other" | "about">) : null;
}

export function parseJobDescription(description: string | null): JobSections {
  const sections: JobSections = { duties: [], requirements: [], howToApply: [], about: [], other: [] };
  let currentSection: SectionKey = "other";

  for (const rawLine of (description ?? "").split("\n")) {
    const heading = detectSection(rawLine);
    if (heading) {
      currentSection = heading;
      continue;
    }
    const line = rawLine.replace(BULLET_PREFIX, "").trim();
    if (line) sections[currentSection].push(line);
  }
  return sections;
}
