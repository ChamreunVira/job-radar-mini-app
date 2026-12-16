import type { Job } from "../../types";

/** Telegram HTML messages need these characters escaped, otherwise the whole message is rejected. */
export const escapeHtml = (text: string): string => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

type MessageJob = Pick<Job, "title" | "company" | "location" | "level" | "url" | "sourceName">;

export function formatJobMessage(job: MessageJob): string {
  const place = [job.company, job.location].filter(Boolean).join(", ");
  const lines = [`<a href="${escapeHtml(job.url)}">${escapeHtml(job.title)}</a>`, place && escapeHtml(place), `${escapeHtml(job.level)} · via ${escapeHtml(job.sourceName)}`];
  return lines.filter(Boolean).join("\n");
}

export function formatDigestMessage(jobs: MessageJob[]): string {
  const heading = `<b>${jobs.length} new job${jobs.length === 1 ? "" : "s"} for you</b>`;
  return [heading, ...jobs.map(formatJobMessage)].join("\n\n");
}
