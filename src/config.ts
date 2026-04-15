import { envSchema } from "./schemas";

export type AppConfig = ReturnType<typeof loadConfig>;

const DEFAULT_LLM_BASE_URL = {
  openrouter: "https://openrouter.ai/api/v1",
  openai: "https://api.openai.com/v1",
} as const;

function withoutTrailingSlash(value: string) {
  return value.replace(/\/+$/, "");
}

export function loadConfig(
  env: Record<string, string | undefined> = process.env,
) {
  const parsed = envSchema.parse(env);
  const llmBaseUrl =
    parsed.LLM_BASE_URL && parsed.LLM_BASE_URL.length > 0
      ? parsed.LLM_BASE_URL
      : DEFAULT_LLM_BASE_URL[parsed.LLM_PROVIDER];

  return {
    server: {
      host: parsed.HOST,
      port: parsed.PORT,
    },
    auth: {
      webhookToken: parsed.WEBHOOK_TOKEN,
    },
    llm: {
      apiKey: parsed.LLM_API_KEY,
      provider: parsed.LLM_PROVIDER,
      baseURL: withoutTrailingSlash(llmBaseUrl),
      model: parsed.LLM_MODEL,
      timeoutMs: parsed.LLM_TIMEOUT_MS,
      reasoning: {
        enabled: parsed.LLM_REASONING_ENABLED,
        level: parsed.LLM_REASONING_LEVEL,
        maxTokens: parsed.LLM_REASONING_MAX_TOKENS,
      },
    },
    bark: {
      baseURL: withoutTrailingSlash(parsed.BARK_BASE_URL),
      deviceKey: parsed.BARK_DEVICE_KEY,
      iconUrl: parsed.BARK_ICON_URL,
      timeoutMs: parsed.FORWARD_TIMEOUT_MS,
    },
  };
}
