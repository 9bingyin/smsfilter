import { createOpenRouter } from "@openrouter/ai-sdk-provider";

import type { AppConfig } from "../config";

export function createOpenRouterModel(config: AppConfig) {
  const provider = createOpenRouter({
    apiKey: config.llm.apiKey,
    baseURL: config.llm.baseURL,
    compatibility: config.llm.compatibility,
  });

  return provider.chat(config.llm.model, {
    ...(config.llm.compatibility === "strict"
      ? { plugins: [{ id: "response-healing" }] }
      : {}),
  });
}
