import { InlineKeyboard, type Api } from "grammy";
import type { Job } from "../../types";
import { formatDigestMessage, formatJobMessage } from "./formatMessages";

/** The part of Telegram that notification logic needs. Tests can replace it with a fake. */
export interface Notifier {
  sendJob(chatId: number, job: Job): Promise<void>;
  sendDigest(chatId: number, jobs: Job[]): Promise<void>;
}

const MESSAGE_OPTIONS = { parse_mode: "HTML", link_preview_options: { is_disabled: true } } as const;

export class TelegramNotifier implements Notifier {
  constructor(private readonly api: Api, private readonly miniAppUrl: string) {}

  async sendJob(chatId: number, job: Job): Promise<void> {
    const buttons = new InlineKeyboard().webApp("Details", `${this.miniAppUrl}/?job=${job.id}`).url("Original post", job.url);
    await this.api.sendMessage(chatId, formatJobMessage(job), { ...MESSAGE_OPTIONS, reply_markup: buttons });
  }

  async sendDigest(chatId: number, jobs: Job[]): Promise<void> {
    const buttons = new InlineKeyboard().webApp("Open all in the app", this.miniAppUrl);
    await this.api.sendMessage(chatId, formatDigestMessage(jobs), { ...MESSAGE_OPTIONS, reply_markup: buttons });
  }
}
