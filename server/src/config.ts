import { z } from "zod";

const parseIdList = (value: string): number[] =>
  value.split(",").map((part) => part.trim()).filter(Boolean).map(Number);

const environmentSchema = z.object({
  DATABASE_URL: z.string().min(1),
  TELEGRAM_BOT_TOKEN: z.string().min(1),
  MINI_APP_URL: z.string().url(),
  ADMIN_TELEGRAM_IDS: z.string().default("").transform(parseIdList),
  PORT: z.coerce.number().int().default(3000),
  SCAN_INTERVAL_MINUTES: z.coerce.number().int().min(5).default(15),
  ALLOW_DEV_AUTH: z.enum(["true", "false"]).default("false").transform((value) => value === "true"),
});

export type Config = z.infer<typeof environmentSchema>;

/** Validates environment variables once, so a typo fails at startup instead of at 3 a.m. */
export function loadConfig(environment: NodeJS.ProcessEnv): Config {
  const result = environmentSchema.safeParse(environment);
  if (!result.success) {
    const problems = result.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`);
    throw new Error(`Invalid environment configuration:\n${problems.join("\n")}`);
  }
  return result.data;
}

export const config = loadConfig(process.env);
