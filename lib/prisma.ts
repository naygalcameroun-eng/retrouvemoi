import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/app/generated/prisma/client";

declare global {
  var prisma: PrismaClient | undefined;
}

let prismaClient: PrismaClient | undefined;

function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL must be set to connect to the database.");
  }

  return new PrismaClient({
    adapter: new PrismaPg({
      connectionString,
      max: 1,
    }),
  });
}

export function getPrismaClient(): PrismaClient {
  if (!prismaClient) {
    prismaClient = globalThis.prisma ?? createPrismaClient();
    if (process.env.NODE_ENV !== "production") {
      globalThis.prisma = prismaClient;
    }
  }

  return prismaClient;
}
