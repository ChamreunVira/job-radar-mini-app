import type { Job, Subscription } from "../../types";
import { DAY_MS } from "../../lib/time";
import { jobMatchesSubscription } from "./jobMatchesSubscription";
import * as jobRepository from "./jobRepository";

const FEED_WINDOW_DAYS = 7;
const CANDIDATE_LIMIT = 300;

/**
 * Newest jobs that fit one user's filters.
 * Matching happens in JavaScript so the rules live in one tested place. That is plenty fast for a
 * few thousand recent jobs; if you grow far beyond that, move the filters into the SQL query.
 */
export async function listMatchingJobs(subscription: Subscription, limit: number, windowMs = FEED_WINDOW_DAYS * DAY_MS): Promise<Job[]> {
  const recentJobs = await jobRepository.listRecent(new Date(Date.now() - windowMs), CANDIDATE_LIMIT);
  return recentJobs.filter((job) => jobMatchesSubscription(job, subscription)).slice(0, limit);
}
