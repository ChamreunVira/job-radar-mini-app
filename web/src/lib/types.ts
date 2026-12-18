/** These types describe the JSON the server sends. Keep them in sync with `server/src/http`. */

export const JOB_LEVELS = ["Intern", "No experience", "Junior", "Senior", "Other"] as const;
export type JobLevel = (typeof JOB_LEVELS)[number];

export const JOB_CATEGORIES = ["Software", "IT Support", "QA", "Data", "Other"] as const;
export type JobCategory = (typeof JOB_CATEGORIES)[number];

export const LOCATION_OPTIONS = ["Phnom Penh", "Siem Reap", "Battambang", "Remote"] as const;

export type DeliveryMode = "digest" | "instant";

export interface Subscription {
  levels: JobLevel[];
  categories: JobCategory[];
  locations: string[];
  includeKeywords: string[];
  excludeKeywords: string[];
  deliveryMode: DeliveryMode;
  checkEveryMinutes: number;
  digestTime: string;
  quietFrom: string;
  quietTo: string;
  dailyCap: number;
  alertsPaused: boolean;
  disabledSourceIds: number[];
}

export interface Me {
  firstName: string;
  isAdmin: boolean;
  subscription: Subscription;
}

export interface JobSummary {
  id: number;
  title: string;
  company: string | null;
  location: string | null;
  level: JobLevel;
  category: JobCategory;
  tags: string[];
  sourceName: string;
  publishedAt: string;
  isSaved: boolean;
}

export interface JobSections {
  duties: string[];
  requirements: string[];
  howToApply: string[];
  about: string[];
  other: string[];
}

export type SourceStatus = "pending" | "ok" | "failing";

export interface HtmlSelectors {
  listItem: string;
  title: string;
  link: string;
  company?: string;
  location?: string;
  description?: string;
  renderJavascript?: boolean;
}

export interface SelectorTestResult {
  count: number;
  samples: Array<{ title: string; url: string }>;
}

export interface JobDetail extends JobSummary {
  originalUrl: string;
  sections: JobSections;
  source: { name: string; status: SourceStatus; lastScanAt: string | null };
}

export interface SourceItem {
  id: number;
  name: string;
  kind: "html" | "telegram_channel";
  url: string;
  selectors: HtmlSelectors | null;
  status: SourceStatus;
  lastScanAt: string | null;
  lastError: string | null;
  newJobsLast24Hours: number;
  isEnabledForMe: boolean;
}

export interface SourcesResponse {
  canManage: boolean;
  sources: SourceItem[];
}
