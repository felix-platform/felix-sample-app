import { defineConfig } from "@felix/sdk";

export default defineConfig({
  name: "crm",
  db: {
    dialect: "postgresql",
    schema: ["./src/db/*.ts"],
    out: "./migrations",
    dbCredentials: { url: process.env.DATABASE_URL! },
  },
  auth: {
    provider: "oidc",
    userProfile: {
      table: "users",
      identity: { iss: "issuer", sub: "subject" },
      active: "active",
      role: { via: "roleId", field: "roles.code" },
    },
  },
  graphql: {
    schema: "crm",
    dbRole: "app_user",
    expose: ["customers", "invoices"],
    permissions: ["./src/permissions/**/*.ts"],
    resolvers: ["./src/resolvers/**/*.ts"],
  },
  worker: {
    workflows: ["./src/workflows/**/*.ts"],
    schedules: ["./src/schedules/**/*.ts"],
  },
  server: { port: 4080 },
});
