import { createApp } from "./app";
import { createBarkForwarder } from "./bark";
import { createSmsClassifier } from "./classifier";
import { loadConfig } from "./config";
import { logger } from "./logger";
import { createOpenRouterModel } from "./providers/openrouter";

const config = loadConfig();
const model = createOpenRouterModel(config);

const app = createApp({
  webhookToken: config.auth.webhookToken,
  classifySms: createSmsClassifier({
    model,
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
  llm_base_url: config.llm.baseURL,
  llm_model: config.llm.model,
});

export default server;
