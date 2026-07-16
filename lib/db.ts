import dotenv from "dotenv"
dotenv.config({ path: `.env.${process.env.NODE_ENV || "development"}` })

import postgres from "postgres"

const connectionString = process.env.POSTGRES_URL

if (!connectionString) {
  throw new Error("POSTGRES_URL environment variable is not set")
}

// Reuse a single client across hot-reloads / serverless invocations.
const globalForDb = globalThis as unknown as { __sql?: ReturnType<typeof postgres> }

export const sql =
  globalForDb.__sql ??
  postgres(connectionString, {
    max: 10,
    idle_timeout: 20,
    connect_timeout: 10,
    prepare: false,
  })

if (process.env.NODE_ENV !== "production") {
  globalForDb.__sql = sql
}
