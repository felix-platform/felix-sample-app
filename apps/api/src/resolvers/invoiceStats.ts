import { defineQuery, nullable, typedSql } from "@felix/sdk";
import { count, eq, isNotNull, sql, sum } from "drizzle-orm";
import { customers } from "../db/customers.ts";
import { invoices } from "../db/invoices.ts";

const total = sum(invoices.amount);
const approved = isNotNull(invoices.approvedAt);
const stats = {
  customerId: customers.id,
  invoiceCount: typedSql(count(invoices.id), "Int!"),
  approvedCount: typedSql(count(invoices.approvedAt), "Int!"),
  totalYen: typedSql(sql`coalesce(${total}, 0)::text`, "String!"),
  approvedYen: typedSql(
    sql`coalesce(${total} filter (where ${approved}), 0)::text`,
    "String!",
  ),
};

export default defineQuery({
  name: "invoiceStats",
  table: "customers",
  input: { customerId: nullable(customers.id) },
  returns: [stats],
  async resolve({ customerId }, { db }) {
    return db
      .select(stats)
      .from(customers)
      .leftJoin(invoices, eq(invoices.customerId, customers.id))
      .where(customerId == null ? undefined : eq(customers.id, customerId))
      .groupBy(customers.id);
  },
});
