import { expect, it } from "vitest";
import { isPathAllowed } from "./robots";

const robotsTxt = `
User-agent: *
Disallow: /private
Allow: /private/public

User-agent: jobalertbot
Disallow: /blocked
`;

it("uses the group written for our bot before the generic one", () => {
  expect(isPathAllowed(robotsTxt, "/blocked/page", "JobAlertBot")).toBe(false);
  expect(isPathAllowed(robotsTxt, "/private", "JobAlertBot")).toBe(true);
});

it("falls back to the wildcard group and prefers the most specific rule", () => {
  expect(isPathAllowed(robotsTxt, "/private/data", "OtherBot")).toBe(false);
  expect(isPathAllowed(robotsTxt, "/private/public/page", "OtherBot")).toBe(true);
  expect(isPathAllowed(robotsTxt, "/jobs", "OtherBot")).toBe(true);
});

it("allows everything when there is no robots.txt", () => {
  expect(isPathAllowed("", "/anything", "JobAlertBot")).toBe(true);
});
