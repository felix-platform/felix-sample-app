import { text, boolean, unique, uuid } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

import { db } from "../../../felix.config.ts";
import { roles } from "./roles.ts";

export const users = db.table(
  "users",
  {
    id: text()
      .primaryKey()
      .default(sql`gen_random_uuid()::text`),
    issuer: text().notNull(),
    subject: text().notNull(),
    name: text().notNull(),
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id),
    active: boolean().notNull().default(true),
  },
  (t) => [unique().on(t.issuer, t.subject)],
);
