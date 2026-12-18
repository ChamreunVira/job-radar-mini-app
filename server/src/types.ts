/** Domain types shared by every module of the server. */

export const JOB_LEVELS = ['Intern', 'No experience', 'Junior', 'Senior', 'Other'] as const;
export type JobLevel = (typeof JOB_LEVELS)[number];

export const JOB_CATEGORIES = ['Software', 'IT Support', 'QA', 'Data', 'Other'] as const;
export type JobCategory = (typeof JOB_CATEGORIES)[number];

export type DeliveryMode = 'digest' | 'instant';
export type SourceKind = 'html' | 'telegram_channel';
export type SourceStatus = 'pending' | 'ok' | 'failing';

/** CSS selectors that tell the HTML scraper where to find each field on a listing page. */
export interface HtmlSelectors {
  listItem: string;
  title: string;
  link: string;
  company?: string;
  location?: string;
  /** Optional: selector for the full description on the job's own page. */
  description?: string;
  /** Set when listings appear only after client-side JavaScript runs. */
  renderJavascript?: boolean;
}

export interface Source {
  id: number;
  name: string;
  kind: SourceKind;
  url: string;
  selectors: HtmlSelectors | null;
  enabled: boolean;
  status: SourceStatus;
  lastScanAt: Date | null;
  lastError: string | null;
}

export interface Job {
  id: number;
  sourceId: number;
  sourceName: string;
  sourceStatus: SourceStatus;
  sourceLastScanAt: Date | null;
  url: string;
  title: string;
  company: string | null;
  location: string | null;
  level: JobLevel;
  category: JobCategory;
  tags: string[];
  description: string | null;
  postedAt: Date | null;
  scrapedAt: Date;
}

export interface User {
  id: number;
  telegramId: number;
  firstName: string;
  timezone: string;
}

export interface Subscription {
  levels: JobLevel[];
  categories: JobCategory[];
  locations: string[];
  includeKeywords: string[];
  excludeKeywords: string[];
  deliveryMode: DeliveryMode;
  checkEveryMinutes: number;
  /** "HH:mm" in the user's timezone. */
  digestTime: string;
  quietFrom: string;
  quietTo: string;
  dailyCap: number;
  alertsPaused: boolean;
  disabledSourceIds: number[];
  lastProcessedAt: Date | null;
}

/** The fields a user is allowed to change. */
export type SubscriptionPatch = Partial<Omit<Subscription, 'lastProcessedAt'>>;
