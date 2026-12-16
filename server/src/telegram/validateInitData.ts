import { createHmac, timingSafeEqual } from "node:crypto";

export interface TelegramUser {
  id: number;
  first_name: string;
}

const DEFAULT_MAX_AGE_SECONDS = 24 * 60 * 60;

/**
 * Verifies the `initData` string that Telegram gives the Mini App.
 * Telegram signs it with a key derived from the bot token, so only data really created by
 * Telegram passes. Returns the user, or null when the data is forged, incomplete or too old.
 * Docs: https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 */
export function validateInitData(
  initData: string,
  botToken: string,
  nowSeconds = Math.floor(Date.now() / 1000),
  maxAgeSeconds = DEFAULT_MAX_AGE_SECONDS,
): TelegramUser | null {
  const params = new URLSearchParams(initData);
  const receivedHash = params.get("hash");
  if (!receivedHash) return null;
  params.delete("hash");

  const dataCheckString = [...params.entries()]
    .sort(([keyA], [keyB]) => keyA.localeCompare(keyB))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");

  const secretKey = createHmac("sha256", "WebAppData").update(botToken).digest();
  const expectedHash = createHmac("sha256", secretKey).update(dataCheckString).digest();
  const receivedBytes = Buffer.from(receivedHash, "hex");
  if (receivedBytes.length !== expectedHash.length || !timingSafeEqual(receivedBytes, expectedHash)) return null;

  const authDate = Number(params.get("auth_date"));
  if (!Number.isFinite(authDate) || nowSeconds - authDate > maxAgeSeconds) return null;

  try {
    const user = JSON.parse(params.get("user") ?? "") as TelegramUser;
    return typeof user.id === "number" && typeof user.first_name === "string" ? user : null;
  } catch {
    return null;
  }
}
