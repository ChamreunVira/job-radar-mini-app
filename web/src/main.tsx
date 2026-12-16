import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { telegramWebApp } from "./lib/telegram";
import "./styles.css";

// Tell Telegram the app is ready and use the full screen height.
telegramWebApp?.ready();
telegramWebApp?.expand();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
