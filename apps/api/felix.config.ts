import { defineConfig } from "@felix/sdk";
import { pgSchema } from "drizzle-orm/pg-core";

export const db = pgSchema("crm");

export default defineConfig({
  name: "crm",
  db: {
    dialect: "postgresql",
    schema: ["./felix.config.ts", "./src/db/schema/*.ts"],
    out: "./src/db/migrations",
    dbCredentials: { url: process.env.DATABASE_URL! },
  },
  auth: {
    provider: "felix",
    userProfile: {
      table: "users",
      usernameField: "email",
      active: "active",
      role: { via: "roleId", field: "roles.code" },
    },
  },
  graphql: {
    schema: db.schemaName,
    dbRole: "app_user",
    expose: ["customers", "invoices"],
    resolvers: ["./src/resolvers/**/*.ts"],
  },
  worker: {
    workflows: ["./src/workflows/**/*.ts"],
    schedules: ["./src/schedules/**/*.ts"],
  },
  server: { port: 4080 },
});
