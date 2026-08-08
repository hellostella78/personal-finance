import { describe, expect, it } from "vitest";

import { getPublicEnvironment } from "./environment";

describe("getPublicEnvironment", () => {
  it("defaults to development", () => {
    expect(getPublicEnvironment({}).NEXT_PUBLIC_APP_ENV).toBe("development");
  });

  it("rejects an unknown environment", () => {
    expect(() => getPublicEnvironment({ NEXT_PUBLIC_APP_ENV: "preview" })).toThrow();
  });
});
