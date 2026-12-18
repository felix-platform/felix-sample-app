import { invoices } from "../../../db/invoices.ts";
import type { InvoiceReport } from "../../contracts.ts";
import { count, sum } from "drizzle-orm";
import { asOwner } from "../../db.ts";

export const summarize: InvoiceReport = (owner) =>
  asOwner(owner, async (tx) => {
    const [row] = await tx
      .select({
        invoiceCount: count(),
        approvedCount: count(invoices.approvedAt),
        totalYen: sum(invoices.amount),
      })
      .from(invoices);
    return { ...row, totalYen: row.totalYen ?? "0" };
  });
