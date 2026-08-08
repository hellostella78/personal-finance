import { resolve } from "node:path";

import { config } from "dotenv";
import { z } from "zod";

const environmentSchema = z.object({
  API_PORT: z.coerce.number().int().min(1).max(65_535).default(4000),
  DATABASE_URL: z.string().min(1).startsWith("postgresql://"),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
});

export type ApiEnvironment = z.infer<typeof environmentSchema>;

export function loadEnvironment(environment: NodeJS.ProcessEnv = process.env): ApiEnvironment {
  config({ path: resolve(process.cwd(), "../../.env"), quiet: true });
  return environmentSchema.parse(environment);
}
