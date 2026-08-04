// ============================================================
// Environment Variable Validation
// ============================================================
// Minimal env vars — most things work out of the box.
// ============================================================

import { z } from "zod";

const envSchema = z.object({
  // App
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_POLL_INTERVAL: z.string().default("3500").transform(Number),

  // Email expiry
  EMAIL_EXPIRY_MINUTES: z.string().default("45").transform(Number),

  // Rate limiting
  RATE_LIMIT_MAX: z.string().default("12").transform(Number),
  RATE_LIMIT_WINDOW: z.string().default("60000").transform(Number),

  // SMTP
  SMTP_PORT: z.string().default("2525").transform(Number),
  SMTP_HOST: z.string().default("0.0.0.0"),

  // Cron secret (simple protection)
  CRON_SECRET: z.string().default("tempmail-cron-secret"),

  // Node
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
});

export type Env = z.infer<typeof envSchema>;

let env: Env | null = null;

export function getEnv(): Env {
  if (env) return env;
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    console.warn("⚠️  Using default env values");
    env = envSchema.parse({});
  } else {
    env = result.data;
  }
  return env;
}
