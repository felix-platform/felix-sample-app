import { defineQuery, nullable } from "@felix/sdk";
import { count, eq, isNotNull, sum } from "drizzle-orm";
import { customers } from "../db/tables/customers.ts";
import { invoices } from "../db/tables/invoices.ts";

const approved = isNotNull(invoices.approvedAt).mapWith(Boolean);

function emptyStats(customerId: string) {
  return {
    customerId,
    invoiceCount: 0,
    approvedCount: 0,
    totalYen: "0",
    approvedYen: "0",
  };
}

export default defineQuery({
  name: "invoiceStats",
  table: "customers",
  input: { customerId: nullable(customers.id) },
  returns: [
    {
      customerId: customers.id,
      invoiceCount: "Int!",
      approvedCount: "Int!",
      totalYen: "String!",
      approvedYen: "String!",
    },
  ],
  async resolve({ customerId }, { db }) {
    const rows = await db
      .select({
        customerId: customers.id,
        approved,
        invoiceCount: count(invoices.id),
        amount: sum(invoices.amount),
      })
      .from(customers)
      .leftJoin(invoices, eq(invoices.customerId, customers.id))
      .where(customerId == null ? undefined : eq(customers.id, customerId))
      .groupBy(customers.id, approved);

    const byCustomer = new Map<string, ReturnType<typeof emptyStats>>();
    for (const row of rows) {
      const stats =
        byCustomer.get(row.customerId) ?? emptyStats(row.customerId);
      const amount = row.amount ?? "0";
      stats.invoiceCount += row.invoiceCount;
      stats.totalYen = (BigInt(stats.totalYen) + BigInt(amount)).toString();
      if (row.approved) {
        stats.approvedCount = row.invoiceCount;
        stats.approvedYen = amount;
      }
      byCustomer.set(row.customerId, stats);
    }
    return [...byCustomer.values()];
  },
});
