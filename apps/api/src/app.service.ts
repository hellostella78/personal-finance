import { Injectable } from "@nestjs/common";
import type { HealthResponse } from "@personal-finance/contracts";

@Injectable()
export class AppService {
  getHealth(): HealthResponse {
    return {
      service: "api",
      status: "ok",
      timestamp: new Date().toISOString(),
    };
  }
}
