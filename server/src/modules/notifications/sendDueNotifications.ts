import { GrammyError } from "grammy";
import type { Subscription, User } from "../../types";
import { toErrorMessage } from "../../lib/errors";
import { DAY_MS, HOUR_MS, sleep } from "../../lib/time";
import { jobMatchesSubscription } from "../jobs/jobMatchesSubscription";
import * as jobRepository from "../jobs/jobRepository";
import * as userRepository from "../users/userRepository";
import { isNotificationDue } from "./notificationSchedule";
import type { Notifier } from "./telegramNotifier";

const RECENT_JOBS_WINDOW_MS = 48 * HOUR_MS;
const CANDIDATE_LIMIT = 300;
const DIGEST_MAX_JOBS = 15;
const PAUSE_BETWEEN_MESSAGES_MS = 100; // Telegram allows about 1 message per second per chat

async function notifyUser(notifier: Notifier, user: User, subscription: Subscription, now: Date): Promise<void> {
  const recentJobs = await jobRepository.listRecent(new Date(now.getTime() - RECENT_JOBS_WINDOW_MS), CANDIDATE_LIMIT);
  const matchingJobs = recentJobs.filter((job) => jobMatchesSubscription(job, subscription));
  const alreadySentIds = await jobRepository.getDeliveredJobIds(user.id, matchingJobs.map((job) => job.id));
  const unsentJobs = matchingJobs.filter((job) => !alreadySentIds.has(job.id));

  if (subscription.deliveryMode === "digest") {
    const jobsToSend = unsentJobs.slice(0, DIGEST_MAX_JOBS);
    if (jobsToSend.length > 0) {
      await notifier.sendDigest(user.telegramId, jobsToSend);
      await jobRepository.recordDeliveries(user.id, jobsToSend.map((job) => job.id));
    }
  } else {
    const sentLast24Hours = await jobRepository.countDeliveriesSince(user.id, new Date(now.getTime() - DAY_MS));
    for (const job of unsentJobs.slice(0, Math.max(0, subscription.dailyCap - sentLast24Hours))) {
      await notifier.sendJob(user.telegramId, job);
      await jobRepository.recordDeliveries(user.id, [job.id]); // saved one by one, so a crash never causes duplicates
      await sleep(PAUSE_BETWEEN_MESSAGES_MS);
    }
  }
  await userRepository.markProcessed(user.id, now);
}

/** Runs every minute. Cheap when nobody is due, because the schedule check needs no database access. */
export async function sendDueNotifications(notifier: Notifier, now = new Date()): Promise<void> {
  for (const { user, subscription } of await userRepository.listSubscribers()) {
    if (subscription.alertsPaused || !isNotificationDue({ subscription, timeZone: user.timezone, now })) continue;

    try {
      await notifyUser(notifier, user, subscription, now);
    } catch (error) {
      const hasBlockedTheBot = error instanceof GrammyError && error.error_code === 403;
      if (hasBlockedTheBot) await userRepository.updateSubscription(user.id, { alertsPaused: true });
      console.warn(`[notify] user ${user.id} failed: ${toErrorMessage(error)}`);
    }
  }
}
