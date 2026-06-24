import { describe, expect, it, mock } from "bun:test";

import type { SmsPayload } from "../src/types";

const generateTextMock = mock();

mock.module("ai", () => ({
  generateText: generateTextMock,
  Output: {
    object: ({ schema }: { schema: unknown }) => ({ schema }),
  },
}));

const { createSmsClassifier } = await import("../src/classifier");

const payload: SmsPayload = {
  sender: "10690000",
  message: "【测试】您的验证码是 123456，5 分钟内有效。",
  timestamp: "2026-04-15T22:00:00+08:00",
};

describe("createSmsClassifier", () => {
  it("retries LLM classification until success", async () => {
    let attempts = 0;
    generateTextMock.mockImplementation(async () => {
      attempts += 1;

      if (attempts < 3) {
        throw new Error("temporary llm failure");
      }

      return {
        output: {
          is_spam: false,
          reason: "登录验证码短信，需要转发",
        },
      };
    });

    const classifySms = createSmsClassifier({
      model: {} as never,
      timeoutMs: 1000,
    });

    const decision = await classifySms(payload);

    expect(decision).toEqual({
      is_spam: false,
      reason: "登录验证码短信，需要转发",
    });
    expect(attempts).toBe(3);
  });

  it("stops retrying LLM classification after 3 attempts", async () => {
    let attempts = 0;
    generateTextMock.mockImplementation(async () => {
      attempts += 1;
      throw new Error("llm failed");
    });

    const classifySms = createSmsClassifier({
      model: {} as never,
      timeoutMs: 1000,
    });

    let error: unknown;
    try {
      await classifySms(payload);
    } catch (caughtError) {
      error = caughtError;
    }

    expect(error).toBeInstanceOf(Error);
    if (!(error instanceof Error)) {
      throw new Error("Expected classifySms to throw an Error");
    }
    expect(error.message).toBe("LLM classification failed");
    expect(attempts).toBe(3);
  });
});
