import { describe, expect, it } from "vitest";

import { healthResponseSchema } from "./health";

describe("healthResponseSchema", () => {
  it("accepts the public health response", () => {
    const result = healthResponseSchema.safeParse({
      service: "api",
      status: "ok",
      timestamp: "2026-01-01T00:00:00.000Z",
    });

    expect(result.success).toBe(true);
  });

  it("rejects an unhealthy value as a successful response", () => {
    const result = healthResponseSchema.safeParse({
      service: "api",
      status: "error",
      timestamp: "2026-01-01T00:00:00.000Z",
    });

    expect(result.success).toBe(false);
  });
});
