import { queryFor, listNodes } from "../../../shared/queries";
import { useQuery } from "@tanstack/react-query";
import { InvoicesDocument } from "../../../generated/graphql";

export function useInvoices(owner: string) {
  return useQuery(
    queryFor("invoices", owner, InvoicesDocument, {}, ({ allInvoices }) =>
      listNodes(allInvoices, "請求書").sort((a, b) =>
        b.issuedOn.localeCompare(a.issuedOn),
      ),
    ),
  );
}
