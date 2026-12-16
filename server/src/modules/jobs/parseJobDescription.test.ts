import { expect, it } from "vitest";
import { parseJobDescription } from "./parseJobDescription";

const description = `Hiring now
Duties & Responsibilities
• Install and configure servers;
• Prepare reports.

Job Requirements:
- Bachelor degree in IT;
- Good English.

How to Apply
Email: hr@example.com
About "Example Co."
We build software.`;

it("groups lines under their headings and strips bullets", () => {
  const sections = parseJobDescription(description);
  expect(sections.other).toEqual(["Hiring now"]);
  expect(sections.duties).toEqual(["Install and configure servers;", "Prepare reports."]);
  expect(sections.requirements).toEqual(["Bachelor degree in IT;", "Good English."]);
  expect(sections.howToApply).toEqual(["Email: hr@example.com"]);
  expect(sections.about).toEqual(["We build software."]);
});

it("returns empty sections for a missing description", () => {
  expect(parseJobDescription(null).duties).toEqual([]);
});
