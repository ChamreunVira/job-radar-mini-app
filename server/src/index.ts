import { config } from "./config";
import { pool } from "./db";
import { createApp } from "./http/createApp";
import { DAY_MS, MINUTE_MS } from "./lib/time";
import * as jobRepository from "./modules/jobs/jobRepository";
import { sendDueNotifications } from "./modules/notifications/sendDueNotifications";
import { TelegramNotifier } from "./modules/notifications/telegramNotifier";
import { scanAllSources } from "./modules/sources/scanSources";
import { startScheduler } from "./scheduler";
import { createBot } from "./telegram/bot";

const JOB_RETENTION_DAYS = 60;

async function main(): Promise<void> {
  const bot = createBot(config.TELEGRAM_BOT_TOKEN, config.MINI_APP_URL, config.ADMIN_TELEGRAM_IDS);
  const notifier = new TelegramNotifier(bot.api, config.MINI_APP_URL);

  const app = createApp({ botToken: config.TELEGRAM_BOT_TOKEN, adminTelegramIds: config.ADMIN_TELEGRAM_IDS, allowDevAuth: config.ALLOW_DEV_AUTH });
  const server = app.listen(config.PORT, () => console.log(`API listening on http://localhost:${config.PORT}`));

  const stopScheduler = startScheduler([
    { name: "scan sources", everyMs: config.SCAN_INTERVAL_MINUTES * MINUTE_MS, run: scanAllSources, runAtStartup: true },
    { name: "send notifications", everyMs: MINUTE_MS, run: () => sendDueNotifications(notifier) },
    { name: "delete old jobs", everyMs: DAY_MS, run: async () => void (await jobRepository.deleteOlderThan(new Date(Date.now() - JOB_RETENTION_DAYS * DAY_MS))) },
  ]);

  try {
    await bot.api.setChatMenuButton({ menu_button: { type: "web_app", text: "Jobs", web_app: { url: config.MINI_APP_URL } } });
  } catch {
    // This menu shortcut is optional; a Telegram API timeout must not take down the web app or bot.
    // Users can still open the Mini App from the /start reply while the shortcut is unavailable.
    console.warn("[telegram] Could not update the menu button. Check the connection to api.telegram.org; the app will keep running.");
  }

  const shutdown = async () => {
    console.log("Shutting down...");
    stopScheduler();
    await bot.stop();
    server.close();
    await pool.end();
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);

  if (config.ALLOW_DEV_AUTH) console.warn("WARNING: ALLOW_DEV_AUTH is on. Never use this in production.");
  await bot.start({ onStart: (botInfo) => console.log(`Telegram bot @${botInfo.username} is running`) });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
