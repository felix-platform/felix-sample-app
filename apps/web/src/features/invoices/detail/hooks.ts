import { queryFor, invalidateCrmQueries } from "../../../shared/queries";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  InvoiceDetailDocument,
  ApproveInvoiceDocument,
  type ApproveInvoiceInput,
} from "../../../generated/graphql";
import { api } from "../../../shared/graphql";

export function useInvoice(owner: string, rowId: string) {
  return useQuery(
    queryFor(
      "invoices",
      owner,
      InvoiceDetailDocument,
      { rowId },
      ({ invoiceByRowId }) => invoiceByRowId,
    ),
  );
}

export function useApproveInvoice(owner: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: ApproveInvoiceInput) => {
      const result = await api.request(ApproveInvoiceDocument, {
        input,
      });
      if (!result.approveInvoice) throw Error("承認できませんでした");
    },
    onSettled: async () => {
      await invalidateCrmQueries(client, owner);
    },
  });
}
