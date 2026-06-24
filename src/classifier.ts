import type { LanguageModelV3CallOptions } from "@ai-sdk/provider";
import { generateText, type LanguageModel, Output } from "ai";

import { AppError } from "./errors";
import { retry } from "./retry";
import { smsDecisionSchema } from "./schemas";
import type { SmsDecision, SmsPayload } from "./types";

const SYSTEM_PROMPT = `
你是一个短信转发决策助手，目标是判断短信是否需要转发给用户。

规则：
1. 只输出 JSON 对象字段 is_spam 和 reason。
2. is_spam=true 表示不需要转发；is_spam=false 表示需要转发。
3. 验证码、动态码、OTP、登录验证、支付验证、设备绑定、改密验证，一律优先转发。
4. 账户安全、异常登录、风险交易、冻结提醒等安全信息，一律优先转发。
5. 真人自然语言沟通，一般转发。
6. 只要短信里有真实验证码，即使混有营销内容，也转发。
7. 普通快递状态、账单提醒、套餐通知、活动促销、营销推广、诈骗钓鱼、群发模板消息，一般不转发。
8. 无法确定时：账户安全相关转发，否则不转发。
9. reason 必须是简短中文短句。
`.trim();

export type ClassifySms = (payload: SmsPayload) => Promise<SmsDecision>;

export function createSmsClassifier(options: {
  model: LanguageModel;
  providerOptions?: LanguageModelV3CallOptions["providerOptions"];
  timeoutMs: number;
}): ClassifySms {
  return async (payload) => {
    try {
      const result = await retry(
        () =>
          generateText({
            model: options.model,
            ...(options.providerOptions
              ? { providerOptions: options.providerOptions }
              : {}),
            output: Output.object({ schema: smsDecisionSchema }),
            system: SYSTEM_PROMPT,
            prompt: [
              "请判断以下短信是否需要转发。",
              `sender: ${payload.sender}`,
              `timestamp: ${payload.timestamp}`,
              `message: ${payload.message}`,
            ].join("\n"),
            temperature: 0,
            abortSignal: AbortSignal.timeout(options.timeoutMs),
          }),
        { attempts: 3 },
      );

      return result.output;
    } catch (error) {
      throw new AppError("LLM classification failed", 502, "llm_failed", {
        cause: error,
      });
    }
  };
}
