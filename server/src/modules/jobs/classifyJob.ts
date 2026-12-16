import type { JobCategory, JobLevel } from "../../types";

interface LevelRule {
  level: JobLevel;
  keywords: string[];
}

/** Order matters: the first rule that matches wins. */
const LEVEL_RULES: LevelRule[] = [
  { level: "Senior", keywords: ["senior", "lead", "manager", "head of", "principal", "architect"] },
  { level: "Intern", keywords: ["intern", "internship", "trainee", "apprentice"] },
  { level: "No experience", keywords: ["no experience", "without experience", "fresh graduate", "fresher", "entry level", "entry-level"] },
  { level: "Junior", keywords: ["junior", "jr"] },
];

const CATEGORY_RULES: Array<{ category: JobCategory; keywords: string[] }> = [
  { category: "QA", keywords: ["qa", "tester", "quality assurance", "testing"] },
  { category: "IT Support", keywords: ["it support", "helpdesk", "help desk", "technical support", "network", "system admin", "sysadmin", "hardware"] },
  { category: "Data", keywords: ["data analyst", "data entry", "data engineer", "data scientist", "business intelligence"] },
  { category: "Software", keywords: ["developer", "engineer", "programmer", "software", "frontend", "front-end", "backend", "back-end", "full stack", "fullstack", "web", "mobile", "devops"] },
];

const KNOWN_TECHNOLOGIES = [
  "Java", "Spring Boot", "React", "Vue.js", "Angular", "Next.js", "TypeScript", "JavaScript", "Node.js",
  "PHP", "Laravel", "Python", "PostgreSQL", "MySQL", "MongoDB", "SQL", "Docker", "Kubernetes", "AWS", "Linux", "Figma", "Excel",
];

const MAX_TAGS = 5;

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** True when `keyword` appears as a whole word, so "intern" does not match "internal". */
function containsKeyword(text: string, keyword: string): boolean {
  return new RegExp(`(^|[^a-z0-9])${escapeRegExp(keyword)}([^a-z0-9]|$)`, "i").test(text);
}

function findLevel(text: string, rules: LevelRule[]): JobLevel | null {
  const match = rules.find((rule) => rule.keywords.some((keyword) => containsKeyword(text, keyword)));
  return match ? match.level : null;
}

export function classifyLevel(title: string, description: string | null): JobLevel {
  const levelFromTitle = findLevel(title, LEVEL_RULES);
  if (levelFromTitle) return levelFromTitle;

  // Descriptions often mention senior colleagues ("you will work with senior engineers"),
  // so "Senior" is only trusted when it appears in the title.
  const rulesWithoutSenior = LEVEL_RULES.filter((rule) => rule.level !== "Senior");
  return (description && findLevel(description, rulesWithoutSenior)) || "Other";
}

export function classifyCategory(title: string): JobCategory {
  const match = CATEGORY_RULES.find((rule) => rule.keywords.some((keyword) => containsKeyword(title, keyword)));
  return match ? match.category : "Other";
}

export function extractTags(title: string, description: string | null): string[] {
  const text = `${title}\n${description ?? ""}`;
  return KNOWN_TECHNOLOGIES.filter((technology) => containsKeyword(text, technology)).slice(0, MAX_TAGS);
}
