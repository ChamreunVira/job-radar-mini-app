export type ContactKind = "mail" | "phone" | "link";

export interface ContactLink {
  kind: ContactKind;
  href: string;
}

const EMAIL_PATTERN = /[\w.+-]+@[\w-]+(\.[\w-]+)+/;
const URL_PATTERN = /https?:\/\/[^\s]+/i;
const TELEGRAM_PATTERN = /\bt\.me\/[\w_]+/i;
const PHONE_PATTERN = /\+?\d[\d\s-]{6,}\d/;

/**
 * Finds something tappable in a "How to apply" line.
 * Only mailto:, tel: and http(s): links are ever produced, so scraped text cannot inject other schemes.
 */
export function findContactLink(line: string): ContactLink | null {
  const email = line.match(EMAIL_PATTERN);
  if (email) return { kind: "mail", href: `mailto:${email[0]}` };

  const url = line.match(URL_PATTERN);
  if (url) return { kind: "link", href: url[0] };

  const telegram = line.match(TELEGRAM_PATTERN);
  if (telegram) return { kind: "link", href: `https://${telegram[0]}` };

  const phone = line.match(PHONE_PATTERN);
  if (phone) return { kind: "phone", href: `tel:${phone[0].replace(/[^\d+]/g, "")}` };

  return null;
}
