import { defineConfig } from "@felix/sdk";

export default defineConfig({
  db: {
    dialect: "postgresql",
    schema: ["./src/db/*.ts"],
    out: "./migrations",
    dbCredentials: { url: process.env.DATABASE_URL! },
  },
  auth: {
    appId: "crm",
    users: "users",
    roles: "roles",
  },
  engine: {
    schema: "crm",
    role: "app_user",
    permissions: ["./src/permissions/**/*.ts"],
    resolvers: ["./src/resolvers/**/*.ts"],
  },
  server: { port: 4080 },
  worker: {
    name: "crm-worker",
    workflows: ["./src/workflows/**/*.ts"],
    schedules: ["./src/schedules/**/*.ts"],
  },
});
