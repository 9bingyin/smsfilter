import { createOpenRouter } from "@openrouter/ai-sdk-provider";

import type { AppConfig } from "../config";
import type { ModelRuntimeConfig } from "./index";

export function createOpenRouterModel(config: AppConfig): ModelRuntimeConfig {
  const provider = createOpenRouter({
    apiKey: config.llm.apiKey,
    baseURL: config.llm.baseURL,
  });

  return {
    model: provider.chat(config.llm.model, {
      plugins: [{ id: "response-healing" }],
      ...(config.llm.reasoning.enabled
        ? {
            reasoning:
              typeof config.llm.reasoning.maxTokens === "number"
                ? { max_tokens: config.llm.reasoning.maxTokens }
                : { effort: config.llm.reasoning.level },
          }
        : {}),
    }),
  };
}
