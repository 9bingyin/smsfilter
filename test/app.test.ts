import { describe, expect, it } from "bun:test";
import { createHmac } from "node:crypto";

import { createApp, processSms } from "../src/app";
import { buildBarkUrl, createBarkForwarder } from "../src/bark";
import { AppError } from "../src/errors";
import type { SmsPayload } from "../src/types";

const payload: SmsPayload = {
  sender: "10690000",
  message: "【测试】您的验证码是 123456，5 分钟内有效。",
  timestamp: "2026-04-15T22:00:00+08:00",
};

const unicodeEmoji = String.fromCodePoint(0x1f389, 0x1f680);

const specialCharacterPayload: SmsPayload = {
  sender: "Bank&Service/Alert",
  message: [
    "【提醒】验证码: 98!@#76",
    "请勿泄露；链接 https://a.example.com/q?a=1&b=2",
    '备注: "账户异常" & <tag>',
    `状态: ok ${unicodeEmoji}`,
  ].join("\n"),
  timestamp: "2026-04-15T22:05:00+08:00",
};

function createTestApp(overrides?: Partial<Parameters<typeof createApp>[0]>) {
  return createApp({
    webhookToken: "secret-token",
    classifySms: async () => ({
      is_spam: false,
      reason: "登录验证码短信，需要转发",
    }),
    forwardToBark: async () => "https://api.day.app/test/url",
    logger: {
      info() {},
      error() {},
    },
    ...overrides,
  });
}

describe("processSms", () => {
  it("does not forward spam messages", async () => {
    const result = await processSms(payload, {
      classifySms: async () => ({
        is_spam: true,
        reason: "营销短信，不需要转发",
      }),
      forwardToBark: async () => {
        throw new Error("should not be called");
      },
    });

    expect(result).toEqual({
      success: true,
      decision: {
        is_spam: true,
        reason: "营销短信，不需要转发",
      },
      forwarded: false,
      barkUrl: null,
    });
  });

  it("forwards non-spam messages", async () => {
    const result = await processSms(payload, {
      classifySms: async () => ({
        is_spam: false,
        reason: "登录验证码短信，需要转发",
      }),
      forwardToBark: async () => "https://api.day.app/test/url",
    });

    expect(result).toEqual({
      success: true,
      decision: {
        is_spam: false,
        reason: "登录验证码短信，需要转发",
      },
      forwarded: true,
      barkUrl: "https://api.day.app/test/url",
    });
  });
});

describe("createApp", () => {
  it("returns 200 on health route", async () => {
    const app = createTestApp();

    const response = await app.fetch(
      new Request("http://localhost/health", { method: "GET" }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ success: true });
  });

  it("returns 401 when token is missing", async () => {
    const app = createTestApp();

    const response = await app.fetch(
      new Request("http://localhost/sms", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify(payload),
      }),
    );

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      success: false,
      code: "unauthorized",
      error: "Unauthorized",
    });
  });

  it("returns 401 when token is invalid", async () => {
    const app = createTestApp();

    const response = await app.fetch(
      new Request("http://localhost/sms?token=wrong-token", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify(payload),
      }),
    );

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      success: false,
      code: "unauthorized",
      error: "Unauthorized",
    });
  });

  it("returns 400 for invalid body", async () => {
    const app = createTestApp();

    const response = await app.fetch(
      new Request("http://localhost/sms?token=secret-token", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({
          sender: "",
          message: "hi",
          timestamp: "2026-04-15",
        }),
      }),
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      success: false,
      code: "invalid_request",
      error: "Too small: expected string to have >=1 characters",
    });
  });

  it("returns 200 and skips Bark for spam", async () => {
    let barkCalled = false;
    const app = createTestApp({
      classifySms: async () => ({
        is_spam: true,
        reason: "营销短信，不需要转发",
      }),
      forwardToBark: async () => {
        barkCalled = true;
        return "https://api.day.app/test/url";
      },
    });

    const response = await app.fetch(
      new Request("http://localhost/sms?token=secret-token", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify(payload),
      }),
    );

    expect(response.status).toBe(200);
    expect(barkCalled).toBe(false);
    expect(await response.json()).toEqual({
      success: true,
      decision: {
        is_spam: true,
        reason: "营销短信，不需要转发",
      },
      forwarded: false,
      barkUrl: null,
    });
  });

  it("returns 502 when classifier fails", async () => {
    const app = createTestApp({
      classifySms: async () => {
        throw new AppError("LLM classification failed", 502, "llm_failed");
      },
    });

    const response = await app.fetch(
      new Request("http://localhost/sms?token=secret-token", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify(payload),
      }),
    );

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({
      success: false,
      code: "llm_failed",
      error: "LLM classification failed",
    });
  });

  it("returns 502 when Bark fails", async () => {
    const app = createTestApp({
      classifySms: async () => ({
        is_spam: false,
        reason: "登录验证码短信，需要转发",
      }),
      forwardToBark: async () => {
        throw new AppError("Bark request failed", 502, "bark_failed");
      },
    });

    const response = await app.fetch(
      new Request("http://localhost/sms?token=secret-token", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify(payload),
      }),
    );

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({
      success: false,
      code: "bark_failed",
      error: "Bark request failed",
    });
  });

  it("accepts special characters and emoji-like unicode content", async () => {
    let forwardedPayload: SmsPayload | null = null;
    const app = createTestApp({
      classifySms: async () => ({
        is_spam: false,
        reason: "特殊字符验证码短信，需要转发",
      }),
      forwardToBark: async (incomingPayload) => {
        forwardedPayload = incomingPayload;
        return "https://api.day.app/test/special";
      },
    });

    const response = await app.fetch(
      new Request("http://localhost/sms?token=secret-token", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify(specialCharacterPayload),
      }),
    );

    expect(response.status).toBe(200);
    expect(forwardedPayload).not.toBeNull();
    if (forwardedPayload === null) {
      throw new Error("forwardedPayload should not be null");
    }
    const actualForwardedPayload = forwardedPayload;
    expect(JSON.stringify(actualForwardedPayload)).toBe(
      JSON.stringify(specialCharacterPayload),
    );
    expect(await response.json()).toEqual({
      success: true,
      decision: {
        is_spam: false,
        reason: "特殊字符验证码短信，需要转发",
      },
      forwarded: true,
      barkUrl: "https://api.day.app/test/special",
    });
  });

  it("accepts a VoCat sms.received webhook and classifies the SMS content", async () => {
    let forwardedPayload: SmsPayload | null = null;
    const app = createTestApp({
      forwardToBark: async (incomingPayload) => {
        forwardedPayload = incomingPayload;
        return "https://api.day.app/test/vocat";
      },
    });
    const raw = JSON.stringify({
      event: "sms.received",
      message: "收到新短信\n内容  验证码 123456",
      timestamp: "2026-04-15T14:00:00Z",
      device_id: "device-1",
      device_label: "EC20",
      number: "10086",
      local_phone: "+85291234567",
      content: "验证码 123456",
    });

    const response = await app.fetch(
      new Request("http://localhost/sms", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-vocat-signature": signVocatBody(raw),
        },
        body: raw,
      }),
    );

    expect(response.status).toBe(200);
    expect(JSON.stringify(forwardedPayload)).toBe(
      JSON.stringify({
        sender: "10086",
        message: "验证码 123456",
        timestamp: "2026-04-15T14:00:00Z",
      }),
    );
    expect(await response.json()).toEqual({
      success: true,
      decision: {
        is_spam: false,
        reason: "登录验证码短信，需要转发",
      },
      forwarded: true,
      barkUrl: "https://api.day.app/test/vocat",
    });
  });

  it("verifies the VoCat signature against the raw body", async () => {
    const app = createTestApp();
    const raw = `{"event":"sms.received","number":"10086","content":"a \\u0026 b","timestamp":"2026-04-15T14:00:00Z","message":"wrapped"}`;
    let forwardedPayload: SmsPayload | null = null;
    const signedApp = createTestApp({
      forwardToBark: async (incomingPayload) => {
        forwardedPayload = incomingPayload;
        return "https://api.day.app/test/vocat";
      },
    });

    const rejected = await app.fetch(
      new Request("http://localhost/sms", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "X-Vocat-Signature": signVocatBody(`${raw} `),
        },
        body: raw,
      }),
    );
    const accepted = await signedApp.fetch(
      new Request("http://localhost/sms", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "X-Vocat-Signature": signVocatBody(raw),
        },
        body: raw,
      }),
    );

    expect(rejected.status).toBe(401);
    expect(accepted.status).toBe(200);
    expect(JSON.stringify(forwardedPayload)).toBe(
      JSON.stringify({
        sender: "10086",
        message: "a & b",
        timestamp: "2026-04-15T14:00:00Z",
      }),
    );
  });

  it("accepts a VoCat webhook with the query token when no signature is sent", async () => {
    const app = createTestApp();

    const response = await app.fetch(
      new Request("http://localhost/sms?token=secret-token", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({
          event: "sms.received",
          number: "10086",
          content: "验证码 123456",
          timestamp: "2026-04-15T14:00:00Z",
          message: "收到新短信",
        }),
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      success: true,
      forwarded: true,
    });
  });

  it("acknowledges VoCat events that are not inbound SMS", async () => {
    for (const event of ["test", "call.received", "automatic_task.completed"]) {
      let classified = false;
      const app = createTestApp({
        classifySms: async () => {
          classified = true;
          return {
            is_spam: false,
            reason: "登录验证码短信，需要转发",
          };
        },
      });
      const raw = JSON.stringify({
        event,
        message: "vocat notification test",
        timestamp: "2026-04-15T14:00:00Z",
      });

      const response = await app.fetch(
        new Request("http://localhost/sms", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "X-Vocat-Signature": signVocatBody(raw),
          },
          body: raw,
        }),
      );

      expect(response.status).toBe(200);
      expect(classified).toBe(false);
      expect(await response.json()).toEqual({
        success: true,
        skipped: true,
        event,
      });
    }
  });

  it("returns 400 for an unsupported VoCat event", async () => {
    const app = createTestApp();
    const raw = JSON.stringify({
      event: "sms.sent",
      message: "ignored",
      timestamp: "2026-04-15T14:00:00Z",
    });

    const response = await app.fetch(
      new Request("http://localhost/sms", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "X-Vocat-Signature": signVocatBody(raw),
        },
        body: raw,
      }),
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      success: false,
      code: "invalid_request",
      error: "Unsupported VoCat event",
    });
  });
});

function signVocatBody(body: string, secret = "secret-token") {
  return `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
}

describe("buildBarkUrl", () => {
  it("encodes sender and message", () => {
    const url = buildBarkUrl({
      baseURL: "https://api.day.app",
      deviceKey: "device-key",
      iconUrl: "https://example.com/icon.png",
      sender: "+86 10010",
      message: "测试 短信 / 123",
    });

    expect(url).toBe(
      "https://api.day.app/device-key/%2B86%2010010/%E6%B5%8B%E8%AF%95%20%E7%9F%AD%E4%BF%A1%20%2F%20123?icon=https%3A%2F%2Fexample.com%2Ficon.png",
    );
  });

  it("encodes symbols, newlines, urls, quotes, and emoji-like unicode", () => {
    const url = buildBarkUrl({
      baseURL: "https://api.day.app",
      deviceKey: "device-key",
      iconUrl: "https://example.com/icon.png",
      sender: specialCharacterPayload.sender,
      message: specialCharacterPayload.message,
    });

    expect(url).toContain(
      `/device-key/${encodeURIComponent(specialCharacterPayload.sender)}/`,
    );
    expect(url).toContain(encodeURIComponent(specialCharacterPayload.message));
    expect(url).toEndWith(
      `?icon=${encodeURIComponent("https://example.com/icon.png")}`,
    );
  });
});

describe("createBarkForwarder", () => {
  it("retries Bark requests until success", async () => {
    let attempts = 0;
    const forwardToBark = createBarkForwarder({
      baseURL: "https://api.day.app",
      deviceKey: "device-key",
      iconUrl: "https://example.com/icon.png",
      timeoutMs: 1000,
      fetchImpl: async () => {
        attempts += 1;
        return new Response(null, { status: attempts < 3 ? 502 : 200 });
      },
    });

    const barkUrl = await forwardToBark(payload);

    expect(barkUrl).toBe(
      "https://api.day.app/device-key/10690000/%E3%80%90%E6%B5%8B%E8%AF%95%E3%80%91%E6%82%A8%E7%9A%84%E9%AA%8C%E8%AF%81%E7%A0%81%E6%98%AF%20123456%EF%BC%8C5%20%E5%88%86%E9%92%9F%E5%86%85%E6%9C%89%E6%95%88%E3%80%82?icon=https%3A%2F%2Fexample.com%2Ficon.png",
    );
    expect(attempts).toBe(3);
  });

  it("stops retrying Bark requests after 3 attempts", async () => {
    let attempts = 0;
    const forwardToBark = createBarkForwarder({
      baseURL: "https://api.day.app",
      deviceKey: "device-key",
      iconUrl: "https://example.com/icon.png",
      timeoutMs: 1000,
      fetchImpl: async () => {
        attempts += 1;
        return new Response(null, { status: 502 });
      },
    });

    let error: unknown;
    try {
      await forwardToBark(payload);
    } catch (caughtError) {
      error = caughtError;
    }

    expect(error).toBeInstanceOf(Error);
    if (!(error instanceof Error)) {
      throw new Error("Expected forwardToBark to throw an Error");
    }
    expect(error.message).toBe("Bark returned non-2xx response");
    expect(attempts).toBe(3);
  });
});
