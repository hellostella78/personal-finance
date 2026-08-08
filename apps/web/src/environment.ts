import { z } from "zod";

const publicEnvironmentSchema = z.object({
  NEXT_PUBLIC_APP_ENV: z.enum(["development", "test", "production"]).default("development"),
});

export function getPublicEnvironment(
  environment: Record<string, string | undefined> = process.env,
): z.infer<typeof publicEnvironmentSchema> {
  return publicEnvironmentSchema.parse(environment);
}
