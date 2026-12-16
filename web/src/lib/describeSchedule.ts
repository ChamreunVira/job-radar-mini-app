import type { Subscription } from "./types";

/** One plain sentence that explains the current schedule to the user. */
export function describeSchedule(subscription: Subscription): string {
  if (subscription.alertsPaused) return "Alerts are paused. Turn them back on with the bell at the top.";
  if (subscription.deliveryMode === "digest") {
    return `You’ll get one message every day at ${subscription.digestTime} with all new matching jobs.`;
  }

  const { checkEveryMinutes, dailyCap, quietFrom, quietTo } = subscription;
  const interval = checkEveryMinutes < 60 ? `${checkEveryMinutes} minutes` : `${checkEveryMinutes / 60} hour${checkEveryMinutes > 60 ? "s" : ""}`;
  return `You’ll get new matches as they appear, checked every ${interval}, up to ${dailyCap} a day. Quiet from ${quietFrom} to ${quietTo}.`;
}
