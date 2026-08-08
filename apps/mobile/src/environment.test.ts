import { describe, expect, it } from "vitest";

import { getMobileEnvironment } from "./environment";

describe("getMobileEnvironment", () => {
  it("accepts production", () => {
    expect(getMobileEnvironment({ EXPO_PUBLIC_APP_ENV: "production" }).EXPO_PUBLIC_APP_ENV).toBe(
      "production",
    );
  });

  it("rejects an unknown environment", () => {
    expect(() => getMobileEnvironment({ EXPO_PUBLIC_APP_ENV: "preview" })).toThrow();
  });
});
