import { definePermissions } from "@felix/sdk";
import { sql } from "drizzle-orm";
import {
  uuid,
  text,
  timestamp,
  integer,
  date,
  check,
  index,
} from "drizzle-orm/pg-core";
import { db } from "../../../felix.config.ts";
import { customers } from "./customers.ts";

const permissions = definePermissions({
  table: "invoices",
  rules({ sql, record, user }) {
    const pending = sql`${record.approvedAt} is null and ${record.approvedBy} is null`;
    return {
      scope: {
        name: "own_invoices",
        using: sql`exists (select 1 from ${customers} where ${customers.id} = ${record.customerId})`,
      },
      insert: { name: "pending_insert", withCheck: pending },
      update: {
        name: "pending_update",
        using: pending,
        withCheck: pending,
        actions: {
          Approve: {
            allow: sql`${user.role} = 'ADMIN'`,
            withCheck: sql`${record.approvedBy} = ${user.id} and ${record.approvedAt} is not null`,
          },
        },
      },
      delete: {
        name: "pending_delete",
        using: sql`${record.approvedAt} is null`,
      },
    };
  },
});

export const invoices = db.table(
  "invoices",
  {
    id: uuid().primaryKey().defaultRandom(),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "restrict" }),
    title: text().notNull(),
    amount: integer().notNull(),
    issuedOn: date("issued_on").notNull().defaultNow(),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    approvedBy: text("approved_by"),
  },
  (t) => [
    index("invoices_customer_idx").on(t.customerId),
    check("valid_invoice", sql`trim(${t.title}) <> '' and ${t.amount} > 0`),
    ...permissions.policies(t),
  ],
);
