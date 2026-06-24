import { describe, expect, it } from "bun:test";

import { retry } from "../src/retry";

describe("retry", () => {
  it("returns the first successful result", async () => {
    let attempts = 0;

    const result = await retry(
      async () => {
        attempts += 1;

        if (attempts < 3) {
          throw new Error("temporary failure");
        }

        return "ok";
      },
      { attempts: 3 },
    );

    expect(result).toBe("ok");
    expect(attempts).toBe(3);
  });

  it("throws the last error after all attempts fail", async () => {
    let attempts = 0;

    let error: unknown;
    try {
      await retry(
        async () => {
          attempts += 1;
          throw new Error(`failure ${attempts}`);
        },
        { attempts: 3 },
      );
    } catch (caughtError) {
      error = caughtError;
    }

    expect(error).toBeInstanceOf(Error);
    if (!(error instanceof Error)) {
      throw new Error("Expected retry to throw an Error");
    }
    expect(error.message).toBe("failure 3");

    expect(attempts).toBe(3);
  });
});
