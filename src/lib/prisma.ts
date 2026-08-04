// ============================================================
// Prisma Client Singleton
// ============================================================
// Prevents multiple Prisma Client instances during hot-reload
// in development. Uses global caching pattern.
// ============================================================

// @ts-expect-error - Prisma client types are generated at build time
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: InstanceType<typeof PrismaClient> | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log:
      process.env.NODE_ENV === "development"
        ? ["query", "error", "warn"]
        : ["error"],
    errorFormat: "pretty",
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export default prisma;
