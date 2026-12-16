import { describe, expect, it } from "vitest";
import { isInQuietHours, isNotificationDue } from "./notificationSchedule";

const baseSubscription = { deliveryMode: "digest", digestTime: "07:30", checkEveryMinutes: 60, quietFrom: "22:00", quietTo: "06:30", lastProcessedAt: null } as const;
const phnomPenh = "Asia/Phnom_Penh"; // UTC+7, no daylight saving

describe("isNotificationDue (digest)", () => {
  it("is not due before the digest time", () => {
    const sixAm = new Date("2026-12-15T23:00:00Z"); // 06:00 in Phnom Penh
    expect(isNotificationDue({ subscription: baseSubscription, timeZone: phnomPenh, now: sixAm })).toBe(false);
  });

  it("is due after the digest time when nothing was sent today", () => {
    const eightAm = new Date("2026-12-16T01:00:00Z");
    expect(isNotificationDue({ subscription: baseSubscription, timeZone: phnomPenh, now: eightAm })).toBe(true);
  });

  it("is not due twice on the same local day", () => {
    const eightAm = new Date("2026-12-16T01:00:00Z");
    const subscription = { ...baseSubscription, lastProcessedAt: new Date("2026-12-16T00:45:00Z") };
    expect(isNotificationDue({ subscription, timeZone: phnomPenh, now: eightAm })).toBe(false);
  });
});

describe("isNotificationDue (instant)", () => {
  const instant = { ...baseSubscription, deliveryMode: "instant" } as const;

  it("waits for the check interval", () => {
    const now = new Date("2026-12-16T05:00:00Z"); // 12:00 local
    const tooSoon = { ...instant, lastProcessedAt: new Date("2026-12-16T04:30:00Z") };
    const longEnough = { ...instant, lastProcessedAt: new Date("2026-12-16T03:30:00Z") };
    expect(isNotificationDue({ subscription: tooSoon, timeZone: phnomPenh, now })).toBe(false);
    expect(isNotificationDue({ subscription: longEnough, timeZone: phnomPenh, now })).toBe(true);
  });

  it("stays silent during quiet hours", () => {
    const eleven = new Date("2026-12-16T16:00:00Z"); // 23:00 local
    expect(isNotificationDue({ subscription: instant, timeZone: phnomPenh, now: eleven })).toBe(false);
  });
});

describe("isInQuietHours", () => {
  it("handles a window that crosses midnight", () => {
    expect(isInQuietHours(23 * 60, "22:00", "06:30")).toBe(true);
    expect(isInQuietHours(5 * 60, "22:00", "06:30")).toBe(true);
    expect(isInQuietHours(12 * 60, "22:00", "06:30")).toBe(false);
  });
});
