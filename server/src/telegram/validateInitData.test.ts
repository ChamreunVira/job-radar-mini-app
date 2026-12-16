import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { validateInitData } from "./validateInitData";

const BOT_TOKEN = "123456:test-token";
const NOW_SECONDS = 1_800_000_000;

/** Builds initData signed the same way Telegram does. */
function signInitData(fields: Record<string, string>, botToken = BOT_TOKEN): string {
  const dataCheckString = Object.entries(fields).sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => `${key}=${value}`).join("\n");
  const secretKey = createHmac("sha256", "WebAppData").update(botToken).digest();
  const hash = createHmac("sha256", secretKey).update(dataCheckString).digest("hex");
  return new URLSearchParams({ ...fields, hash }).toString();
}

const validFields = { auth_date: String(NOW_SECONDS - 60), user: JSON.stringify({ id: 42, first_name: "Vira" }) };

describe("validateInitData", () => {
  it("accepts data signed with the bot token", () => {
    expect(validateInitData(signInitData(validFields), BOT_TOKEN, NOW_SECONDS)).toEqual({ id: 42, first_name: "Vira" });
  });

  it("rejects data signed with another token", () => {
    expect(validateInitData(signInitData(validFields, "other:token"), BOT_TOKEN, NOW_SECONDS)).toBeNull();
  });

  it("rejects tampered data", () => {
    const tampered = signInitData(validFields).replace("Vira", "Mallory");
    expect(validateInitData(tampered, BOT_TOKEN, NOW_SECONDS)).toBeNull();
  });

  it("rejects expired data", () => {
    const oldFields = { ...validFields, auth_date: String(NOW_SECONDS - 3 * 24 * 60 * 60) };
    expect(validateInitData(signInitData(oldFields), BOT_TOKEN, NOW_SECONDS)).toBeNull();
  });

  it("rejects data without a hash", () => {
    expect(validateInitData("auth_date=1", BOT_TOKEN, NOW_SECONDS)).toBeNull();
  });
});
