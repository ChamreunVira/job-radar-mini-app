import { queryRows } from "../../db";
import type { Subscription, SubscriptionPatch, User } from "../../types";

const SUBSCRIPTION_COLUMNS = `
  s.levels, s.categories, s.locations, s.include_keywords, s.exclude_keywords, s.delivery_mode,
  s.check_every_minutes, to_char(s.digest_time, 'HH24:MI') AS digest_time,
  to_char(s.quiet_from, 'HH24:MI') AS quiet_from, to_char(s.quiet_to, 'HH24:MI') AS quiet_to,
  s.daily_cap, s.alerts_paused, s.disabled_source_ids, s.last_processed_at`;

/** Whitelist: only these columns can ever be changed through `updateSubscription`. */
const COLUMN_BY_PATCH_FIELD: Record<keyof SubscriptionPatch, string> = {
  levels: "levels",
  categories: "categories",
  locations: "locations",
  includeKeywords: "include_keywords",
  excludeKeywords: "exclude_keywords",
  deliveryMode: "delivery_mode",
  checkEveryMinutes: "check_every_minutes",
  digestTime: "digest_time",
  quietFrom: "quiet_from",
  quietTo: "quiet_to",
  dailyCap: "daily_cap",
  alertsPaused: "alerts_paused",
  disabledSourceIds: "disabled_source_ids",
};

/** Creates the user on first contact (with default settings) and refreshes the name afterwards. */
export async function upsertUser(telegramUser: { id: number; first_name: string }): Promise<User> {
  const [user] = await queryRows<User>(
    `INSERT INTO users (telegram_id, first_name) VALUES ($1, $2)
     ON CONFLICT (telegram_id) DO UPDATE SET first_name = EXCLUDED.first_name
     RETURNING id, telegram_id, first_name, timezone`,
    [telegramUser.id, telegramUser.first_name],
  );
  await queryRows(`INSERT INTO subscriptions (user_id) VALUES ($1) ON CONFLICT DO NOTHING`, [user.id]);
  return user;
}

export async function getSubscription(userId: number): Promise<Subscription> {
  const [subscription] = await queryRows<Subscription>(`SELECT ${SUBSCRIPTION_COLUMNS} FROM subscriptions s WHERE s.user_id = $1`, [userId]);
  if (!subscription) throw new Error(`No subscription for user ${userId}`);
  return subscription;
}

export async function updateSubscription(userId: number, patch: SubscriptionPatch): Promise<Subscription> {
  const changes = Object.entries(patch) as Array<[keyof SubscriptionPatch, unknown]>;
  if (changes.length > 0) {
    const assignments = changes.map(([field], index) => {
      const column = COLUMN_BY_PATCH_FIELD[field];
      if (!column) throw new Error(`Unknown subscription field: ${field}`);
      return `${column} = $${index + 2}`;
    });
    await queryRows(`UPDATE subscriptions SET ${assignments.join(", ")} WHERE user_id = $1`, [userId, ...changes.map(([, value]) => value)]);
  }
  return getSubscription(userId);
}

export const markProcessed = (userId: number, processedAt: Date) =>
  queryRows(`UPDATE subscriptions SET last_processed_at = $2 WHERE user_id = $1`, [userId, processedAt]);

export async function listSubscribers(): Promise<Array<{ user: User; subscription: Subscription }>> {
  const rows = await queryRows<User & Subscription>(
    `SELECT u.id, u.telegram_id, u.first_name, u.timezone, ${SUBSCRIPTION_COLUMNS}
     FROM users u JOIN subscriptions s ON s.user_id = u.id`,
  );
  return rows.map(({ id, telegramId, firstName, timezone, ...subscription }) => ({
    user: { id, telegramId, firstName, timezone },
    subscription,
  }));
}
