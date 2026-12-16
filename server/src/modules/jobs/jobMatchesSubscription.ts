import type { Job, Subscription } from "../../types";

type MatchableJob = Pick<Job, "sourceId" | "title" | "company" | "location" | "level" | "category" | "tags">;
type MatchableSubscription = Omit<Subscription, "lastProcessedAt" | "deliveryMode" | "checkEveryMinutes" | "digestTime" | "quietFrom" | "quietTo" | "dailyCap" | "alertsPaused">;

const includesAny = (text: string, keywords: string[]) => keywords.some((keyword) => text.includes(keyword.toLowerCase()));

/** Decides whether a job fits what one user asked for. Pure function: easy to test. */
export function jobMatchesSubscription(job: MatchableJob, subscription: MatchableSubscription): boolean {
  if (subscription.disabledSourceIds.includes(job.sourceId)) return false;
  if (!subscription.levels.includes(job.level)) return false;
  if (!subscription.categories.includes(job.category)) return false;

  // An empty location list means "anywhere". A job without a location is never hidden.
  if (subscription.locations.length > 0 && job.location && !includesAny(job.location.toLowerCase(), subscription.locations)) return false;

  const searchableText = [job.title, job.company ?? "", ...job.tags].join(" ").toLowerCase();
  if (subscription.includeKeywords.length > 0 && !includesAny(searchableText, subscription.includeKeywords)) return false;
  if (includesAny(searchableText, subscription.excludeKeywords)) return false;

  return true;
}
