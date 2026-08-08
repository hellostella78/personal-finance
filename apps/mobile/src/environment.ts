import { z } from "zod";

const mobileEnvironmentSchema = z.object({
  EXPO_PUBLIC_APP_ENV: z.enum(["development", "test", "production"]).default("development"),
});

export function getMobileEnvironment(
  environment: Record<string, string | undefined> = process.env,
): z.infer<typeof mobileEnvironmentSchema> {
  return mobileEnvironmentSchema.parse(environment);
}
