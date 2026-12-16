import { useEffect } from "react";
import { telegramWebApp } from "../lib/telegram";

/** Shows Telegram's native back button while `isVisible` is true. */
export function useTelegramBackButton(isVisible: boolean, onBack: () => void): void {
  useEffect(() => {
    const backButton = telegramWebApp?.BackButton;
    if (!backButton || !isVisible) return;

    backButton.show();
    backButton.onClick(onBack);
    return () => {
      backButton.offClick(onBack);
      backButton.hide();
    };
  }, [isVisible, onBack]);
}
