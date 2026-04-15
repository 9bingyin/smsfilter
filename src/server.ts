import { createApp } from "./app";
import { createBarkForwarder } from "./bark";
import { createSmsClassifier } from "./classifier";
import { loadConfig } from "./config";
import { logger } from "./logger";
import { createLanguageModel } from "./providers";

const config = loadConfig();
const runtimeConfig = createLanguageModel(config);

const app = createApp({
  webhookToken: config.auth.webhookToken,
  classifySms: createSmsClassifier({
    model: runtimeConfig.model,
    providerOptions: runtimeConfig.providerOptions,
    timeoutMs: config.llm.timeoutMs,
  }),
  forwardToBark: createBarkForwarder({
    baseURL: config.bark.baseURL,
    deviceKey: config.bark.deviceKey,
    iconUrl: config.bark.iconUrl,
    timeoutMs: config.bark.timeoutMs,
  }),
  logger,
});

const server = Bun.serve({
  hostname: config.server.host,
  port: config.server.port,
  fetch: app.fetch,
});

logger.info("server started", {
  host: config.server.host,
  port: config.server.port,
  llm_provider: config.llm.provider,
  llm_base_url: config.llm.baseURL,
  llm_model: config.llm.model,
  llm_reasoning_enabled: config.llm.reasoning.enabled,
  llm_reasoning_level: config.llm.reasoning.level,
  llm_reasoning_max_tokens: config.llm.reasoning.maxTokens ?? null,
});

export default server;
