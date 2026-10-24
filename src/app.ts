import { ZodError } from "zod";

import { AppError } from "./errors";
import { logger as defaultLogger } from "./logger";
import type { ProcessResult, SmsDecision, SmsPayload } from "./types";
import { parseIncomingSms, verifyVocatSignature } from "./vocat";

type Logger = {
  info(message: string, context?: Record<string, unknown>): void;
  error(message: string, context?: Record<string, unknown>): void;
};

type AppDependencies = {
  webhookToken: string;
  classifySms: (payload: SmsPayload) => Promise<SmsDecision>;
  forwardToBark: (payload: SmsPayload) => Promise<string>;
  logger?: Logger;
};

export function createApp(deps: AppDependencies) {
  const logger = deps.logger ?? defaultLogger;

  return {
    async fetch(request: Request) {
      const url = new URL(request.url);

      if (request.method === "GET" && url.pathname === "/health") {
        return Response.json({ success: true });
      }

      if (request.method !== "POST" || url.pathname !== "/sms") {
        return Response.json(
          { success: false, error: "Not Found" },
          { status: 404 },
        );
      }

      const startedAt = Date.now();

      try {
        const rawBody = new Uint8Array(await request.arrayBuffer());
        assertAuthorized(request, url, deps.webhookToken, rawBody);

        const incoming = parseIncomingSms(
          JSON.parse(new TextDecoder().decode(rawBody)),
        );
        if (incoming.kind === "skipped") {
          logger.info("vocat event skipped", {
            event: incoming.event,
            duration_ms: Date.now() - startedAt,
          });

          return Response.json({
            success: true,
            skipped: true,
            event: incoming.event,
          });
        }

        const result = await processSms(incoming.payload, deps);

        logger.info("sms processed", {
          sender: incoming.payload.sender,
          forwarded: result.forwarded,
          is_spam: result.decision.is_spam,
          reason: result.decision.reason,
          duration_ms: Date.now() - startedAt,
        });

        return Response.json(result);
      } catch (error) {
        const response = toErrorResponse(error);

        logger.error("sms processing failed", {
          status: response.status,
          code: response.body.code,
          error: response.body.error,
          duration_ms: Date.now() - startedAt,
        });

        return Response.json(response.body, { status: response.status });
      }
    },
  };
}

function assertAuthorized(
  request: Request,
  url: URL,
  webhookToken: string,
  rawBody: Uint8Array,
) {
  const signature = request.headers.get("x-vocat-signature");
  if (signature && verifyVocatSignature(signature, webhookToken, rawBody)) {
    return;
  }

  const token = url.searchParams.get("token");
  if (token !== webhookToken) {
    throw new AppError("Unauthorized", 401, "unauthorized");
  }
}

export async function processSms(
  payload: SmsPayload,
  deps: Pick<AppDependencies, "classifySms" | "forwardToBark">,
): Promise<ProcessResult> {
  const decision = await deps.classifySms(payload);

  if (decision.is_spam) {
    return {
      success: true,
      decision,
      forwarded: false,
      barkUrl: null,
    };
  }

  const barkUrl = await deps.forwardToBark(payload);

  return {
    success: true,
    decision,
    forwarded: true,
    barkUrl,
  };
}

function toErrorResponse(error: unknown) {
  if (error instanceof ZodError) {
    return {
      status: 400,
      body: {
        success: false,
        code: "invalid_request",
        error: error.issues.map((issue) => issue.message).join("; "),
      },
    };
  }

  if (error instanceof SyntaxError) {
    return {
      status: 400,
      body: {
        success: false,
        code: "invalid_json",
        error: "Request body must be valid JSON",
      },
    };
  }

  if (error instanceof AppError) {
    return {
      status: error.status,
      body: {
        success: false,
        code: error.code,
        error: error.message,
      },
    };
  }

  return {
    status: 500,
    body: {
      success: false,
      code: "internal_error",
      error: "Internal server error",
    },
  };
}
