import { Bot, InlineKeyboard, type Context } from "grammy";
import { formatDigestMessage } from "../modules/notifications/formatMessages";
import { listMatchingJobs } from "../modules/jobs/feedService";
import * as userRepository from "../modules/users/userRepository";

const REPLY_OPTIONS = { parse_mode: "HTML", link_preview_options: { is_disabled: true } } as const;
const JOBS_COMMAND_LIMIT = 5;

export function createBot(token: string, miniAppUrl: string): Bot {
  const bot = new Bot(token);
  const openAppKeyboard = new InlineKeyboard().webApp("Open Job Alerts", miniAppUrl);

  /** Finds (or creates) the person who sent the message. */
  const loadUser = (context: Context) => {
    if (!context.from) throw new Error("Message has no sender");
    return userRepository.upsertUser(context.from);
  };

  bot.command("start", async (context) => {
    const user = await loadUser(context);
    await context.reply(
      `Hi ${user.firstName}! I collect internship and junior IT jobs and send them to you.\n\nTap the button to choose your filters, schedule and sources.`,
      { reply_markup: openAppKeyboard },
    );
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
