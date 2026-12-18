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
import { crm } from "./namespace.ts";
import { customers } from "./customers.ts";
import { permissions } from "../permissions/invoices.ts";

export const invoices = crm.table(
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
