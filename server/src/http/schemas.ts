import { z } from "zod";
import { JOB_CATEGORIES, JOB_LEVELS } from "../types";

const timeOfDay = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use the format HH:mm");
const keywordList = z.array(z.string().trim().toLowerCase().min(1).max(40)).max(30);

/** Every field is optional: the app sends only what the user changed. */
export const subscriptionPatchSchema = z
  .object({
    levels: z.array(z.enum(JOB_LEVELS)),
    categories: z.array(z.enum(JOB_CATEGORIES)),
    locations: z.array(z.string().trim().min(1).max(50)).max(20),
    includeKeywords: keywordList,
    excludeKeywords: keywordList,
    deliveryMode: z.enum(["digest", "instant"]),
    checkEveryMinutes: z.number().int().min(15).max(1440),
    digestTime: timeOfDay,
    quietFrom: timeOfDay,
    quietTo: timeOfDay,
    dailyCap: z.number().int().min(1).max(50),
    alertsPaused: z.boolean(),
    disabledSourceIds: z.array(z.number().int()).max(100),
  })
  .partial()
  .strict();

export const addSourceSchema = z.object({ url: z.string().min(1).max(500) }).strict();

const selector = z.string().trim().min(1).max(200);
export const htmlSelectorsSchema = z.object({
  listItem: selector,
  title: selector,
  link: selector,
  company: selector.optional(),
  location: selector.optional(),
  description: selector.optional(),
  renderJavascript: z.boolean().optional(),
}).strict();
export const updateSourceSchema = z
  .object({
    name: z.string().trim().min(1).max(60),
    enabled: z.boolean(),
    selectors: htmlSelectorsSchema,
  })
  .partial()
  .strict();
