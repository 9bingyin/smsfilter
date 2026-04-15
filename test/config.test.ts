import { describe, expect, it } from "bun:test";

import { loadConfig } from "../src/config";

const baseEnv = {
  HOST: "0.0.0.0",
  PORT: "3000",
  WEBHOOK_TOKEN: "secret-token",
  LLM_API_KEY: "test-key",
  LLM_MODEL: "openai/gpt-4o-mini",
  LLM_TIMEOUT_MS: "15000",
  LLM_REASONING_ENABLED: "false",
  LLM_REASONING_LEVEL: "medium",
  LLM_REASONING_MAX_TOKENS: "",
  BARK_BASE_URL: "https://api.day.app",
  BARK_DEVICE_KEY: "device-key",
  BARK_ICON_URL:
    "https://raw.githubusercontent.com/9bingyin/static/main/images/GIKHQE5bAAAQM06.jpg",
  FORWARD_TIMEOUT_MS: "8000",
} satisfies Record<string, string>;

describe("loadConfig", () => {
  it("uses OpenRouter default base URL", () => {
    const config = loadConfig({
      ...baseEnv,
      LLM_PROVIDER: "openrouter",
      LLM_BASE_URL: "",
    });

    expect(config.llm.provider).toBe("openrouter");
    expect(config.llm.baseURL).toBe("https://openrouter.ai/api/v1");
  });

  it("uses OpenAI default base URL", () => {
    const config = loadConfig({
      ...baseEnv,
      LLM_PROVIDER: "openai",
      LLM_MODEL: "gpt-5-mini",
      LLM_BASE_URL: "",
    });

    expect(config.llm.provider).toBe("openai");
    expect(config.llm.baseURL).toBe("https://api.openai.com/v1");
  });

  it("uses custom base URL when provided", () => {
    const config = loadConfig({
      ...baseEnv,
      LLM_PROVIDER: "openai",
      LLM_MODEL: "gpt-5-mini",
      LLM_BASE_URL: "https://proxy.example.com/v1/",
    });

    expect(config.llm.baseURL).toBe("https://proxy.example.com/v1");
  });

  it("parses reasoning settings", () => {
    const config = loadConfig({
      ...baseEnv,
      LLM_PROVIDER: "openrouter",
      LLM_BASE_URL: "",
      LLM_REASONING_ENABLED: "true",
      LLM_REASONING_LEVEL: "high",
      LLM_REASONING_MAX_TOKENS: "512",
    });

    expect(config.llm.reasoning).toEqual({
      enabled: true,
      level: "high",
      maxTokens: 512,
    });
  });
});
