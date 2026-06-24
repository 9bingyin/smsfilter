import { AppError } from "./errors";
import { retry } from "./retry";
import type { SmsPayload } from "./types";

type FetchImpl = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export function buildBarkUrl(options: {
  baseURL: string;
  deviceKey: string;
  iconUrl: string;
  sender: string;
  message: string;
}) {
  const sender = encodeURIComponent(options.sender);
  const message = encodeURIComponent(options.message);
  const icon = encodeURIComponent(options.iconUrl);

  return `${options.baseURL}/${options.deviceKey}/${sender}/${message}?icon=${icon}`;
}

export type ForwardToBark = (payload: SmsPayload) => Promise<string>;

export function createBarkForwarder(options: {
  baseURL: string;
  deviceKey: string;
  iconUrl: string;
  timeoutMs: number;
  fetchImpl?: FetchImpl;
}): ForwardToBark {
  const fetchImpl = options.fetchImpl ?? fetch;

  return async (payload) => {
    const url = buildBarkUrl({
      baseURL: options.baseURL,
      deviceKey: options.deviceKey,
      iconUrl: options.iconUrl,
      sender: payload.sender,
      message: payload.message,
    });

    try {
      await retry(
        async () => {
          const response = await fetchImpl(url, {
            method: "GET",
            signal: AbortSignal.timeout(options.timeoutMs),
          });

          if (!response.ok) {
            throw new AppError(
              "Bark returned non-2xx response",
              502,
              "bark_failed",
            );
          }
        },
        { attempts: 3 },
      );
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }

      throw new AppError("Bark request failed", 502, "bark_failed", {
        cause: error,
      });
    }

    return url;
  };
}
