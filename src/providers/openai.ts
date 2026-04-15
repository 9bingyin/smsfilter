import { createOpenAI } from "@ai-sdk/openai";

import type { AppConfig } from "../config";

export function createOpenAIModel(config: AppConfig) {
  const provider = createOpenAI({
    apiKey: config.llm.apiKey,
    baseURL: config.llm.baseURL,
  });

  return provider(config.llm.model);
}
