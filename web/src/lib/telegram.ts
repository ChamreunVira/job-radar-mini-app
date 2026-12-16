/** A thin wrapper around the object Telegram injects into Mini Apps (window.Telegram.WebApp). */

interface TelegramBackButton {
  show(): void;
  hide(): void;
  onClick(callback: () => void): void;
  offClick(callback: () => void): void;
}

interface TelegramWebApp {
  initData: string;
  ready(): void;
  expand(): void;
  BackButton: TelegramBackButton;
}

declare global {
  interface Window {
    Telegram?: { WebApp: TelegramWebApp };
  }
}

/** Undefined when the page is opened in a normal browser instead of inside Telegram. */
export const telegramWebApp = window.Telegram?.WebApp;

export const getInitData = (): string => telegramWebApp?.initData ?? "";
