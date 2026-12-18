import { definePermissions } from "@felix/sdk";
import { sql } from "drizzle-orm";
import { text, uuid, check } from "drizzle-orm/pg-core";

import { db } from "../../../felix.config.ts";
import { users } from "./users.ts";

const permissions = definePermissions({
  table: "customers",
  rules: ({ sql, user }) => ({
    scope: {
      name: "own_customers",
      using: sql`${customers.owner} = ${user.id}`,
    },
  }),
});

export const customers = db.table(
  "customers",
  {
    id: uuid().primaryKey().defaultRandom(),
    company: text().notNull(),
    contact: text().notNull(),
    email: text().notNull(),
    owner: text()
      .notNull()
      .default(sql`current_setting('app.owner', true)`)
      .references(() => users.id, { onDelete: "restrict" }),
  },
  (t) => [
    check(
      "required_fields",
      sql`trim(${t.company}) <> '' and trim(${t.contact}) <> '' and position('@' in ${t.email}) > 1`,
    ),
    ...permissions.policies(),
  ],
);
