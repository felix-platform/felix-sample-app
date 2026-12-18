import { text, boolean, check, uuid } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

import { db } from "../../../felix.config.ts";
import { roles } from "./roles.ts";

export const users = db.table(
  "users",
  {
    id: text()
      .primaryKey()
      .default(sql`gen_random_uuid()::text`),
    email: text().notNull().unique(),
    name: text().notNull(),
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id),
    active: boolean().notNull().default(true),
  },
  (t) => [
    check(
      "users_email_canonical",
      sql`${t.email} = lower(btrim(${t.email})) and ${t.email} <> ''`,
    ),
  ],
);
