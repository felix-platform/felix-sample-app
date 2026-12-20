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
    issuer: process.env.FELIX_IDP_ISSUER ?? "http://localhost:4318",
    origin: process.env.APP_ORIGIN ?? "http://127.0.0.1:5173",
    userProfile: {
      table: "users",
      usernameField: "email",
      active: "active",
      role: { via: "roleId", field: "roles.code" },
    },
  },
  frontend: {
    clientId: "VITE_FELIX_CLIENT_ID",
    issuer: "VITE_FELIX_ISSUER",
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
