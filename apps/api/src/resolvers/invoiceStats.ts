import { agg, defineQuery, defineSelection, nullable } from "@felix/sdk";
import { eq, isNotNull } from "drizzle-orm";
import { customers } from "../db/customers.ts";
import { invoices } from "../db/invoices.ts";

const stats = defineSelection({
  customerId: customers.id,
  invoiceCount: agg.count(invoices.id),
  approvedCount: agg.count(invoices.approvedAt),
  totalYen: agg.sumText(invoices.amount),
  approvedYen: agg.sumText(invoices.amount, {
    filter: isNotNull(invoices.approvedAt),
  }),
});

export default defineQuery({
  name: "invoiceStats",
  table: "customers",
  input: { customerId: nullable(stats.types.customerId) },
  returns: [stats.types],
  async resolve({ customerId }, { db }) {
    return db
      .select(stats.fields)
      .from(customers)
      .leftJoin(invoices, eq(invoices.customerId, customers.id))
      .where(customerId == null ? undefined : eq(customers.id, customerId))
      .groupBy(customers.id);
  },
});
