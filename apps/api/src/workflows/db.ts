import config from "../../felix.config.ts";
import { resolve } from "node:path";

import { and, eq } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { sql } from "drizzle-orm";
import { isOwner, type Owner } from "./contracts.ts";

const { users, roles } = await config.authTables(
  resolve(import.meta.dirname, "../.."),
);
const db = drizzle(config.dbCredentials.url);
const issuer = process.env.IDP_ISSUER
  ? new URL(process.env.IDP_ISSUER).href.replace(/\/$/, "")
  : undefined;
if (!issuer) throw Error("IDP_ISSUER is required");
const active = and(eq(users.active, true), eq(users.issuer, issuer));
export async function activeOwners() {
  return (await db.select({ id: users.id }).from(users).where(active)).map(
    (u) => u.id,
  );
}

export async function asOwner<T>(
  owner: Owner,
  read: (tx: NodePgDatabase) => Promise<T>,
) {
  if (!isOwner(owner)) throw new Error("Invalid report owner");
  return db.transaction(
    async (tx) => {
      const [user] = await tx
        .select({ role: roles.code })
        .from(users)
        .innerJoin(roles, eq(users.roleId, roles.id))
        .where(and(active, eq(users.id, owner)));
      if (!user) throw Error("Inactive CRM user");
      await tx.execute(sql`set local role app_user`);
      await tx.execute(
        sql`select set_config('app.owner', ${owner}, true),set_config('app.user_role',${user.role},true)`,
      );
      return read(tx);
    },
    { accessMode: "read only" },
  );
}
export async function onWorkerShutdown() {
  await db.$client.end();
}
