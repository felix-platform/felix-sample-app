import { defineQuery } from "@felix/sdk";
import { count, eq, isNotNull, sql, sum } from "drizzle-orm";
import { customers } from "../db/customers.ts";
import { invoices } from "../db/invoices.ts";

const fields = {
  invoiceCount: "Int!",
  approvedCount: "Int!",
  totalYen: "String!",
  approvedYen: "String!",
} as const;

const amount = sum(invoices.amount);
const totals = {
  invoiceCount: count(invoices.id),
  approvedCount: count(invoices.approvedAt),
  totalYen: sql<string>`coalesce(${amount}, 0)::text`,
  approvedYen: sql<string>`coalesce(${amount} filter (where ${isNotNull(invoices.approvedAt)}), 0)::text`,
};

export default defineQuery({
  name: "invoiceStats",
  table: "invoices",
  input: { customerId: "UUID!" },
  returns: fields,
  async resolve({ customerId }, { db }) {
    const [stats] = await db
      .select(totals)
      .from(invoices)
      .where(eq(invoices.customerId, customerId));
    return stats;
  },
});

export const invoiceStatsByCustomerPlugin = defineQuery({
  name: "invoiceStatsByCustomer",
  table: "customers",
  returns: [{ customerId: "UUID!", ...fields }],
  async resolve(_, { db }) {
    return db
      .select({ customerId: customers.id, ...totals })
      .from(customers)
      .leftJoin(invoices, eq(invoices.customerId, customers.id))
      .groupBy(customers.id);
  },
});
