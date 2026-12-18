import type { InvoiceSummaryFragment } from "../../generated/graphql";
export function normalize<
  T extends {
    invoicesByCustomerId: { nodes: (InvoiceSummaryFragment | null)[] };
  },
>(row: T) {
  return {
    ...row,
    invoices: row.invoicesByCustomerId.nodes.filter((i) => i !== null),
  };
}
