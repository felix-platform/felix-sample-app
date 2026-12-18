import { invoices } from "../../../db/schema/invoices.ts";
import { count, sum } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";

export async function summarize(tx: NodePgDatabase) {
  const [row] = await tx
    .select({
      invoiceCount: count(),
      approvedCount: count(invoices.approvedAt),
      totalYen: sum(invoices.amount),
    })
    .from(invoices);
  return { ...row, totalYen: row.totalYen ?? "0" };
}
