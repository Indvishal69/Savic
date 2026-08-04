// ============================================================
// Environment Variable Validation
// ============================================================
// Validates all required env vars at startup using Zod.
// Fails fast with clear error messages in production.
// ============================================================

import { z } from "zod";

const envSchema = z.object({
  // Database
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  DIRECT_URL: z.string().min(1, "DIRECT_URL is required"),

  // Redis
  UPSTASH_REDIS_REST_URL: z.string().min(1, "UPSTASH_REDIS_REST_URL is required"),
  UPSTASH_REDIS_REST_TOKEN: z.string().min(1, "UPSTASH_REDIS_REST_TOKEN is required"),

  // Mailgun
  MAILGUN_API_KEY: z.string().min(1, "MAILGUN_API_KEY is required"),
  MAILGUN_SIGNING_KEY: z.string().min(1, "MAILGUN_SIGNING_KEY is required"),
  MAILGUN_DOMAIN: z.string().min(1, "MAILGUN_DOMAIN is required"),

  // Auth
  NEXTAUTH_SECRET: z.string().min(32, "NEXTAUTH_SECRET must be at least 32 characters"),
  NEXTAUTH_URL: z.string().url("NEXTAUTH_URL must be a valid URL"),

  // Cron
  CRON_SECRET: z.string().min(16, "CRON_SECRET must be at least 16 characters"),

  // App
  NEXT_PUBLIC_APP_URL: z.string().url("NEXT_PUBLIC_APP_URL must be a valid URL"),
  EMAIL_EXPIRY_MINUTES: z.string().default("45").transform(Number),
  NEXT_PUBLIC_POLL_INTERVAL: z.string().default("3500").transform(Number),
  MAX_ATTACHMENT_SIZE: z.string().default("26214400").transform(Number),
  RATE_LIMIT_MAX: z.string().default("12").transform(Number),
  RATE_LIMIT_WINDOW: z.string().default("60000").transform(Number),

  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
});

export type Env = z.infer<typeof envSchema>;

// Only validate in non-build environments to avoid blocking the build
let env: Env | null = null;

export function getEnv(): Env {
  if (env) return env;

  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    const errors = result.error.issues
      .map((issue) => `  ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");

    if (process.env.NODE_ENV === "production") {
      throw new Error(`❌ Invalid environment variables:\n${errors}`);
    }

    // In development, warn but don't crash
    console.warn(`⚠️  Missing env vars (using defaults):\n${errors}`);

    // Return partial defaults for development
    return {
      DATABASE_URL: process.env.DATABASE_URL || "postgresql://localhost:5432/tempmail",
      DIRECT_URL: process.env.DIRECT_URL || "postgresql://localhost:5432/tempmail",
      UPSTASH_REDIS_REST_URL: process.env.UPSTASH_REDIS_REST_URL || "http://localhost:6379",
      UPSTASH_REDIS_REST_TOKEN: process.env.UPSTASH_REDIS_REST_TOKEN || "test",
      MAILGUN_API_KEY: process.env.MAILGUN_API_KEY || "key-test",
      MAILGUN_SIGNING_KEY: process.env.MAILGUN_SIGNING_KEY || "test-signing-key",
      MAILGUN_DOMAIN: process.env.MAILGUN_DOMAIN || "mg.test.com",
      NEXTAUTH_SECRET: process.env.NEXTAUTH_SECRET || "dev-secret-at-least-32-characters-long!!",
      NEXTAUTH_URL: process.env.NEXTAUTH_URL || "http://localhost:3000",
      CRON_SECRET: process.env.CRON_SECRET || "dev-cron-secret-at-least-16",
      NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
      EMAIL_EXPIRY_MINUTES: 45,
      NEXT_PUBLIC_POLL_INTERVAL: 3500,
      MAX_ATTACHMENT_SIZE: 26214400,
      RATE_LIMIT_MAX: 12,
      RATE_LIMIT_WINDOW: 60000,
      NODE_ENV: "development",
    };
  }

  env = result.data;
  return env;
}
