import type { LanguageModelV3CallOptions } from "@ai-sdk/provider";
import type { LanguageModel } from "ai";

import type { AppConfig } from "../config";
import { createOpenAIModel } from "./openai";
import { createOpenRouterModel } from "./openrouter";

export type ModelRuntimeConfig = {
  model: LanguageModel;
  providerOptions?: LanguageModelV3CallOptions["providerOptions"];
};

export function createLanguageModel(config: AppConfig): ModelRuntimeConfig {
  switch (config.llm.provider) {
    case "openai":
      return createOpenAIModel(config);
    case "openrouter":
      return createOpenRouterModel(config);
  }
}
