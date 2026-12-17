import { Bot, InlineKeyboard, type Context } from "grammy";
import { formatDigestMessage } from "../modules/notifications/formatMessages";
import { listMatchingJobs } from "../modules/jobs/feedService";
import { scanAllSources } from "../modules/sources/scanSources";
import * as userRepository from "../modules/users/userRepository";

const REPLY_OPTIONS = { parse_mode: "HTML", link_preview_options: { is_disabled: true } } as const;
const JOBS_COMMAND_LIMIT = 5;

export function createBot(token: string, miniAppUrl: string, adminTelegramIds: number[] = []): Bot {
  const bot = new Bot(token);
  const adminIds = new Set(adminTelegramIds);

  const createStartKeyboard = (telegramId: number) => {
    const keyboard = new InlineKeyboard().webApp("Set up job alerts", miniAppUrl);
    if (adminIds.has(telegramId)) keyboard.row().text("Scan jobs now", "scan_now");
    return keyboard;
  };
  const openAppKeyboard = new InlineKeyboard().webApp("Open Job Alerts", miniAppUrl);

  /** Finds (or creates) the person who sent the message. */
  const loadUser = (context: Context) => {
    if (!context.from) throw new Error("Message has no sender");
    return userRepository.upsertUser(context.from);
  };

  bot.command("start", async (context) => {
    const user = await loadUser(context);
    const isAdmin = context.from ? adminIds.has(context.from.id) : false;
    await context.reply(
      `Hi ${user.firstName}! I find internship and junior IT jobs and send you alerts.\n\nChoose your filters, sources and alert schedule${isAdmin ? ". Or scan for new jobs now." : "."}`,
      { reply_markup: context.from ? createStartKeyboard(context.from.id) : openAppKeyboard },
    );
  });

  bot.callbackQuery("scan_now", async (context) => {
    if (!adminIds.has(context.from.id)) {
      await context.answerCallbackQuery({ text: "Only admins can start a scan." });
      return;
    }

    await context.answerCallbackQuery({ text: "Scanning enabled job sources…" });
    try {
      await scanAllSources();
      await context.reply("Scan complete. Open Job Alerts or send /jobs to see matching listings.", { reply_markup: openAppKeyboard });
    } catch (error) {
      console.error("[bot] manual source scan failed:", error);
      await context.reply("The scan could not be completed. Please try again later.");
    }
  });

  bot.command("jobs", async (context) => {
    const user = await loadUser(context);
    const jobs = await listMatchingJobs(await userRepository.getSubscription(user.id), JOBS_COMMAND_LIMIT);
    if (jobs.length === 0) return void (await context.reply("No new jobs match your filters right now. Try widening them in the app.", { reply_markup: openAppKeyboard }));
    await context.reply(formatDigestMessage(jobs), { ...REPLY_OPTIONS, reply_markup: openAppKeyboard });
  });

  bot.command("pause", async (context) => {
    await userRepository.updateSubscription((await loadUser(context)).id, { alertsPaused: true });
    await context.reply("Alerts paused. Send /resume when you want them back.");
  });

  bot.command("resume", async (context) => {
    await userRepository.updateSubscription((await loadUser(context)).id, { alertsPaused: false });
    await context.reply("Alerts are back on.");
  });

  bot.catch((error) => console.error("[bot] unhandled error:", error.error));
  return bot;
}
