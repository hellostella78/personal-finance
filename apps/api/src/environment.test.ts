import { describe, expect, it } from "vitest";

import { loadEnvironment } from "./environment";

describe("loadEnvironment", () => {
  it("accepts safe local settings", () => {
    const environment = loadEnvironment({
      API_PORT: "4100",
      DATABASE_URL: "postgresql://local:local@localhost:5432/local",
      NODE_ENV: "test",
    });

    expect(environment).toEqual({
      API_PORT: 4100,
      DATABASE_URL: "postgresql://local:local@localhost:5432/local",
      NODE_ENV: "test",
    });
  });

  it("rejects a non-PostgreSQL database URL", () => {
    expect(() =>
      loadEnvironment({
        DATABASE_URL: "https://example.com/database",
      }),
    ).toThrow();
  });
});
