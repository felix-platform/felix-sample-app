import { defineQuery, fieldsOf, nullable } from "@felix/sdk";
import { count, eq, isNotNull, sql, sum } from "drizzle-orm";
import { customers } from "../db/customers.ts";
import { invoices } from "../db/invoices.ts";

const f = fieldsOf(customers);
const amount = sum(invoices.amount);

export default defineQuery({
  name: "invoiceStats",
  table: "customers",
  input: { customerId: nullable(f.id) },
  returns: [
    {
      customerId: f.id,
      invoiceCount: "Int!",
      approvedCount: "Int!",
      totalYen: "String!",
      approvedYen: "String!",
    },
  ],
  async resolve({ customerId }, { db }) {
    return db
      .select({
        customerId: customers.id,
        invoiceCount: count(invoices.id),
        approvedCount: count(invoices.approvedAt),
        totalYen: sql<string>`coalesce(${amount}, 0)::text`,
        approvedYen: sql<string>`coalesce(${amount} filter (where ${isNotNull(invoices.approvedAt)}), 0)::text`,
      })
      .from(customers)
      .leftJoin(invoices, eq(invoices.customerId, customers.id))
      .where(customerId == null ? undefined : eq(customers.id, customerId))
      .groupBy(customers.id);
  },
});
