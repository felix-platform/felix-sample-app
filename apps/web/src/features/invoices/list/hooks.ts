import { useCrmQuery, listNodes } from "../../../shared/queries";
import { InvoicesDocument } from "../../../generated/graphql";

export function useInvoices() {
  return useCrmQuery(InvoicesDocument, {}, ({ allInvoices }) =>
    listNodes(allInvoices, "請求書").sort((a, b) =>
      b.issuedOn.localeCompare(a.issuedOn),
    ),
  );
}
