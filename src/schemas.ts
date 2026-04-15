import { z } from "zod";

export const smsPayloadSchema = z.object({
  sender: z.string().trim().min(1).max(64),
  message: z.string().trim().min(1).max(5000),
  timestamp: z.string().trim().min(1).max(128),
});

export const smsDecisionSchema = z.object({
  is_spam: z.boolean(),
  reason: z.string().trim().min(1).max(40),
});

export const envSchema = z
  .object({
    HOST: z.string().trim().min(1).default("0.0.0.0"),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    WEBHOOK_TOKEN: z.string().trim().min(1, "WEBHOOK_TOKEN is required"),
    LLM_API_KEY: z.string().trim().min(1, "LLM_API_KEY is required"),
    LLM_BASE_URL: z
      .string()
      .trim()
      .url()
      .default("https://openrouter.ai/api/v1"),
    LLM_MODEL: z.string().trim().min(1).default("openai/gpt-4o-mini"),
    LLM_COMPATIBILITY: z.enum(["strict", "compatible"]).default("strict"),
    LLM_TIMEOUT_MS: z.coerce.number().int().min(1000).default(15000),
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
  })
  .superRefine((env, ctx) => {
    const normalizedBaseUrl = env.LLM_BASE_URL.replace(/\/+$/, "");
    const defaultBaseUrl = "https://openrouter.ai/api/v1";

    if (
      normalizedBaseUrl !== defaultBaseUrl &&
      env.LLM_COMPATIBILITY !== "compatible"
    ) {
      ctx.addIssue({
        code: "custom",
        message:
          "When LLM_BASE_URL is customized, LLM_COMPATIBILITY must be compatible",
        path: ["LLM_COMPATIBILITY"],
      });
    }
  });
