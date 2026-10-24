import { z } from "zod";

export const smsPayloadSchema = z.object({
  sender: z.string().trim().min(1).max(64),
  message: z.string().trim().min(1).max(5000),
  timestamp: z.string().trim().min(1).max(128),
});

export const vocatSmsWebhookSchema = z.object({
  event: z.literal("sms.received"),
  number: z.string().trim().min(1).max(128),
  content: z.string().trim().min(1).max(5000),
  timestamp: z.string().trim().min(1).max(128),
});

export const smsDecisionSchema = z.object({
  is_spam: z.boolean(),
  reason: z.string().trim().min(1).max(40),
});

export const envSchema = z.object({
  HOST: z.string().trim().min(1).default("0.0.0.0"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  WEBHOOK_TOKEN: z.string().trim().min(1, "WEBHOOK_TOKEN is required"),
  LLM_API_KEY: z.string().trim().min(1, "LLM_API_KEY is required"),
  LLM_PROVIDER: z.enum(["openrouter", "openai"]).default("openrouter"),
  LLM_BASE_URL: z.string().trim().url().optional().or(z.literal("")),
  LLM_MODEL: z.string().trim().min(1).default("openai/gpt-4o-mini"),
  LLM_TIMEOUT_MS: z.coerce.number().int().min(1000).default(15000),
  LLM_REASONING_ENABLED: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
  LLM_REASONING_LEVEL: z
    .enum(["minimal", "low", "medium", "high", "xhigh"])
    .default("medium"),
  LLM_REASONING_MAX_TOKENS: z
    .string()
    .trim()
    .optional()
    .or(z.literal(""))
    .transform((value) => {
      if (!value) {
        return undefined;
      }

      const parsed = Number(value);
      if (!Number.isInteger(parsed) || parsed <= 0) {
        throw new Error("LLM_REASONING_MAX_TOKENS must be a positive integer");
      }

      return parsed;
    }),
  BARK_BASE_URL: z.string().trim().url().default("https://api.day.app"),
  BARK_DEVICE_KEY: z.string().trim().min(1, "BARK_DEVICE_KEY is required"),
  BARK_ICON_URL: z
    .string()
    .trim()
    .url()
    .default(
      "https://raw.githubusercontent.com/9bingyin/static/main/images/GIKHQE5bAAAQM06.jpg",
    ),
  FORWARD_TIMEOUT_MS: z.coerce.number().int().min(1000).default(8000),
});
