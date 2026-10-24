import { createHmac, timingSafeEqual } from "node:crypto";

import { AppError } from "./errors";
import { smsPayloadSchema, vocatSmsWebhookSchema } from "./schemas";
import type { SmsPayload } from "./types";

const signaturePrefix = "sha256=";

const skippedVocatEvents = new Set([
  "test",
  "call.received",
  "automatic_task.completed",
]);

export type IncomingSms =
  | { kind: "sms"; payload: SmsPayload }
  | { kind: "skipped"; event: string };

export function verifyVocatSignature(
  header: string,
  secret: string,
  body: Uint8Array,
) {
  if (!header.startsWith(signaturePrefix)) {
    return false;
  }

  const providedHex = header.slice(signaturePrefix.length).trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(providedHex)) {
    return false;
  }

  const expected = createHmac("sha256", secret).update(body).digest();
  const provided = Buffer.from(providedHex, "hex");

  return timingSafeEqual(expected, provided);
}

export function parseIncomingSms(body: unknown): IncomingSms {
  const event = readEvent(body);
  if (event === undefined) {
    return { kind: "sms", payload: smsPayloadSchema.parse(body) };
  }

  if (event === "sms.received") {
    const parsed = vocatSmsWebhookSchema.parse(body);
    return {
      kind: "sms",
      payload: {
        sender: parsed.number,
        message: parsed.content,
        timestamp: parsed.timestamp,
      },
    };
  }

  if (skippedVocatEvents.has(event)) {
    return { kind: "skipped", event };
  }

  throw new AppError("Unsupported VoCat event", 400, "invalid_request");
}

function readEvent(body: unknown) {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return undefined;
  }

  if (!("event" in body) || typeof body.event !== "string") {
    return undefined;
  }

  return body.event;
}
