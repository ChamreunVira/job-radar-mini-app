import { toErrorMessage } from "./lib/errors";

export interface ScheduledTask {
  name: string;
  everyMs: number;
  run: () => Promise<void>;
  /** Run once shortly after startup instead of waiting a full interval. */
  runAtStartup?: boolean;
}

const STARTUP_DELAY_MS = 5_000;

/** Runs each task on its own timer and never lets one task overlap with itself. Returns a stop function. */
export function startScheduler(tasks: ScheduledTask[]): () => void {
  const timers: NodeJS.Timeout[] = [];

  for (const task of tasks) {
    let isRunning = false;
    const runOnce = async () => {
      if (isRunning) return;
      isRunning = true;
      try {
        await task.run();
      } catch (error) {
        console.error(`[scheduler] ${task.name} failed: ${toErrorMessage(error)}`);
      } finally {
        isRunning = false;
      }
    };

    timers.push(setInterval(runOnce, task.everyMs));
    if (task.runAtStartup) timers.push(setTimeout(runOnce, STARTUP_DELAY_MS));
  }

  return () => timers.forEach((timer) => { clearInterval(timer); clearTimeout(timer); });
}
