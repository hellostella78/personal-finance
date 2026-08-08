import { Controller, Get } from "@nestjs/common";
import type { HealthResponse } from "@personal-finance/contracts";

// Nest dependency injection needs this runtime value for emitted decorator metadata.
// eslint-disable-next-line @typescript-eslint/consistent-type-imports
import { AppService } from "./app.service";

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get("health")
  getHealth(): HealthResponse {
    return this.appService.getHealth();
  }
}
