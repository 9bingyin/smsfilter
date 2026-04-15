import { createOpenAI } from "@ai-sdk/openai";

import type { AppConfig } from "../config";
import type { ModelRuntimeConfig } from "./index";

export function createOpenAIModel(config: AppConfig): ModelRuntimeConfig {
  const provider = createOpenAI({
    apiKey: config.llm.apiKey,
    baseURL: config.llm.baseURL,
  });

  return {
    model: provider(config.llm.model),
    providerOptions: config.llm.reasoning.enabled
      ? {
          openai: {
            reasoningEffort: config.llm.reasoning.level,
          },
        }
      : undefined,
  };
}
