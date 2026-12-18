import { defineConfig } from "@felix/sdk";
import { eq } from "drizzle-orm";
import { pgSchema } from "drizzle-orm/pg-core";

export const db = pgSchema("crm");

export default defineConfig({
  name: "crm",
  db: {
    dialect: "postgresql",
    schema: ["./felix.config.ts", "./src/db/tables/*.ts"],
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
    hooks: {
      async beforeLogin({ claims, db, tables: { users, roles, profile } }) {
        const [member] = await db
          .select({ id: roles.id })
          .from(roles.table)
          .where(eq(roles.code, "MEMBER"));
        if (!member) return;
        const name = typeof claims.name === "string" && claims.name.trim();
        await db
          .insert(users.table)
          .values({
            [profile.identity.iss]: claims.iss,
            [profile.identity.sub]: claims.sub,
            name: name || `ユーザー ${crypto.randomUUID().slice(0, 8)}`,
            [profile.role.via]: member.id,
          })
          .onConflictDoNothing({ target: [users.issuer, users.subject] });
      },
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
