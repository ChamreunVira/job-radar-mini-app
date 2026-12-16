import { describe, expect, it } from "vitest";
import { classifyCategory, classifyLevel, extractTags } from "./classifyJob";

describe("classifyLevel", () => {
  it("detects internships from the title", () => {
    expect(classifyLevel("Frontend Intern", null)).toBe("Intern");
  });

  it("detects no-experience roles", () => {
    expect(classifyLevel("IT Support, no experience needed", null)).toBe("No experience");
  });

  it("detects senior roles from the title", () => {
    expect(classifyLevel("Senior DevOps Engineer", null)).toBe("Senior");
  });

  it("ignores senior colleagues mentioned in the description", () => {
    expect(classifyLevel("Developer", "Fresh graduate welcome. You will learn from senior engineers.")).toBe("No experience");
  });

  it("does not confuse words that only contain a keyword", () => {
    expect(classifyLevel("Internal Tools Developer", null)).toBe("Other");
  });
});

describe("classifyCategory", () => {
  it.each([
    ["QA Tester Trainee", "QA"],
    ["Network Engineer", "IT Support"],
    ["Data Entry Intern", "Data"],
    ["Junior Java Developer", "Software"],
    ["Sales Executive", "Other"],
  ])("classifies %s as %s", (title, expected) => {
    expect(classifyCategory(title)).toBe(expected);
  });
});

describe("extractTags", () => {
  it("finds known technologies once and limits the result", () => {
    expect(extractTags("Java Developer", "Spring Boot and PostgreSQL, React, Docker, AWS, Linux")).toHaveLength(5);
  });
});
