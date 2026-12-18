import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { roles } from "../schema/roles.ts";

export async function seedMasters(tx: Pick<NodePgDatabase, "insert">) {
  await tx
    .insert(roles)
    .values([{ code: "ADMIN" }, { code: "MEMBER" }])
    .onConflictDoNothing({ target: roles.code });
}
