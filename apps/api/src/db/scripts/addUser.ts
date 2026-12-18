import config from "../../../felix.config.ts";
import { and, eq } from "drizzle-orm";
import { resolve } from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";

const [subject, name, role = "MEMBER", id] = process.argv.slice(2);
if (
  !subject ||
  !name ||
  !role ||
  (id !== undefined && !/^[a-zA-Z0-9_-]{1,80}$/.test(id))
) {
  throw Error(
    "Usage: npm run user:add -- <sub> <name> [role-code] [existing-owner-id]",
  );
}
if (!process.env.IDP_ISSUER) throw Error("IDP_ISSUER is required");
const issuer = new URL(process.env.IDP_ISSUER).href.replace(/\/$/, "");
const { users, roles, profile } = await config.authTables(
  resolve(import.meta.dirname, "../../.."),
);
const db = drizzle(config.dbCredentials.url);
try {
  const [selected] = await db
    .select({ id: roles.id })
    .from(roles.table)
    .where(eq(roles.code, role));
  if (!selected) throw Error("Unknown role code");
  const account = {
    [profile.identity.iss]: issuer,
    [profile.identity.sub]: subject,
    name,
    [profile.role.via]: selected.id,
  };
  const [created] = await db
    .insert(users.table)
    .values({ ...account, id })
    .onConflictDoUpdate({
      target: users.id,
      set: { ...account, [profile.active]: true },
      setWhere: and(
        eq(users.issuer, "urn:crm:unbound"),
        eq(users.active, false),
        eq(users.subject, users.id),
      ),
    })
    .returning({ id: users.id });
  if (!created) throw Error("This owner ID is already registered");
  console.log("CRM user added", { ...created, role });
} finally {
  await db.$client.end();
}
