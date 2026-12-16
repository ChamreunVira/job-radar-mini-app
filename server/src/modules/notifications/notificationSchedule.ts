import type { Subscription } from "../../types";
import { MINUTE_MS } from "../../lib/time";

interface LocalClock {
  /** Calendar date in the user's timezone, e.g. "2026-12-16". */
  date: string;
  minutesSinceMidnight: number;
}

export const toMinutes = (time: string): number => {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
};

export function getLocalClock(moment: Date, timeZone: string): LocalClock {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(moment);
  const read = (type: string) => parts.find((part) => part.type === type)?.value ?? "00";
  return { date: `${read("year")}-${read("month")}-${read("day")}`, minutesSinceMidnight: Number(read("hour")) * 60 + Number(read("minute")) };
}

/** Quiet hours can cross midnight, for example 22:00 to 06:30. */
export function isInQuietHours(minutesSinceMidnight: number, quietFrom: string, quietTo: string): boolean {
  const from = toMinutes(quietFrom);
  const to = toMinutes(quietTo);
  if (from === to) return false;
  return from < to ? minutesSinceMidnight >= from && minutesSinceMidnight < to : minutesSinceMidnight >= from || minutesSinceMidnight < to;
}

interface DueCheckInput {
  subscription: Pick<Subscription, "deliveryMode" | "digestTime" | "checkEveryMinutes" | "quietFrom" | "quietTo" | "lastProcessedAt">;
  timeZone: string;
  now: Date;
}

/** Answers: "is it time to look for jobs to send to this user?" */
export function isNotificationDue({ subscription, timeZone, now }: DueCheckInput): boolean {
  const { lastProcessedAt } = subscription;
  const clock = getLocalClock(now, timeZone);

  if (subscription.deliveryMode === "digest") {
    const isAfterDigestTime = clock.minutesSinceMidnight >= toMinutes(subscription.digestTime);
    const alreadyProcessedToday = lastProcessedAt !== null && getLocalClock(lastProcessedAt, timeZone).date === clock.date;
    return isAfterDigestTime && !alreadyProcessedToday;
  }

  if (isInQuietHours(clock.minutesSinceMidnight, subscription.quietFrom, subscription.quietTo)) return false;
  return lastProcessedAt === null || now.getTime() - lastProcessedAt.getTime() >= subscription.checkEveryMinutes * MINUTE_MS;
}
