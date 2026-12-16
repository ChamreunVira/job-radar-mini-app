import { describe, expect, it } from "vitest";
import { jobMatchesSubscription } from "./jobMatchesSubscription";

const job = { sourceId: 1, title: "Junior Java Developer", company: "Angkor Pay", location: "Phnom Penh", level: "Junior", category: "Software", tags: ["Java"] } as const;
const subscription = {
  levels: ["Intern", "Junior"], categories: ["Software"], locations: [], includeKeywords: [], excludeKeywords: [], disabledSourceIds: [],
} as const;

const match = (changes: object = {}) =>
  jobMatchesSubscription({ ...job, tags: [...job.tags] }, { ...subscription, levels: [...subscription.levels], categories: [...subscription.categories], locations: [], includeKeywords: [], excludeKeywords: [], disabledSourceIds: [], ...changes } as never);

describe("jobMatchesSubscription", () => {
  it("matches when level and category are selected", () => expect(match()).toBe(true));
  it("rejects an unselected level", () => expect(match({ levels: ["Intern"] })).toBe(false));
  it("rejects a disabled source", () => expect(match({ disabledSourceIds: [1] })).toBe(false));
  it("rejects a different location", () => expect(match({ locations: ["Siem Reap"] })).toBe(false));
  it("accepts a matching location", () => expect(match({ locations: ["phnom penh"] })).toBe(true));
  it("requires an include keyword when one is set", () => {
    expect(match({ includeKeywords: ["react"] })).toBe(false);
    expect(match({ includeKeywords: ["java"] })).toBe(true);
  });
  it("rejects an excluded keyword", () => expect(match({ excludeKeywords: ["angkor"] })).toBe(false));
});
