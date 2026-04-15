import { envSchema } from "./schemas";

export type AppConfig = ReturnType<typeof loadConfig>;

function withoutTrailingSlash(value: string) {
  return value.replace(/\/+$/, "");
}

export function loadConfig(
  env: Record<string, string | undefined> = process.env,
) {
  const parsed = envSchema.parse(env);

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
      baseURL: withoutTrailingSlash(parsed.LLM_BASE_URL),
      model: parsed.LLM_MODEL,
      compatibility: parsed.LLM_COMPATIBILITY,
      timeoutMs: parsed.LLM_TIMEOUT_MS,
    },
    bark: {
      baseURL: withoutTrailingSlash(parsed.BARK_BASE_URL),
      deviceKey: parsed.BARK_DEVICE_KEY,
      iconUrl: parsed.BARK_ICON_URL,
      timeoutMs: parsed.FORWARD_TIMEOUT_MS,
    },
  };
}
