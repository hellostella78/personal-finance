import { describe, expect, it } from "vitest";

import { AppService } from "./app.service";

describe("AppService", () => {
  it("returns an API health response", () => {
    const response = new AppService().getHealth();

    expect(response.service).toBe("api");
    expect(response.status).toBe("ok");
    expect(Number.isNaN(Date.parse(response.timestamp))).toBe(false);
  });
});
