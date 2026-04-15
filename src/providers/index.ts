import type { LanguageModel } from "ai";

import type { AppConfig } from "../config";
import { createOpenAIModel } from "./openai";
import { createOpenRouterModel } from "./openrouter";

export function createLanguageModel(config: AppConfig): LanguageModel {
  switch (config.llm.provider) {
    case "openai":
      return createOpenAIModel(config);
    case "openrouter":
      return createOpenRouterModel(config);
  }
}
