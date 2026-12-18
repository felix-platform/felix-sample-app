import {
  queryFor,
  listNodes,
  invalidateCrmQueries,
} from "../../../shared/queries";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../../shared/graphql";
import {
  CreateInvoiceDocument,
  UpdateInvoiceDocument,
  DeleteInvoiceDocument,
  InvoiceCustomersDocument,
  type InvoiceInput,
} from "../../../generated/graphql";

export function useInvoiceCustomers(owner: string) {
  return useQuery(
    queryFor(
      "customers",
      owner,
      InvoiceCustomersDocument,
      {},
      ({ allCustomers }) =>
        listNodes(allCustomers, "顧客").sort((a, b) =>
          a.company.localeCompare(b.company, "ja"),
        ),
    ),
  );
}
type Change =
  | { action: "create"; invoice: InvoiceInput }
  | { action: "update"; id: string; invoice: InvoiceInput }
  | { action: "delete"; id: string };
export function useInvoiceChange(owner: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (change: Change) => {
      if (change.action === "delete") {
        const { deleteInvoice } = await api.request(DeleteInvoiceDocument, {
          input: { id: change.id },
        });
        if (!deleteInvoice?.deletedInvoiceId) throw Error("削除に失敗しました");
        return null;
      }
      const result =
        change.action === "create"
          ? (
              await api.request(CreateInvoiceDocument, {
                input: { invoice: change.invoice },
              })
            ).createInvoice
          : (
              await api.request(UpdateInvoiceDocument, {
                input: { id: change.id, invoicePatch: change.invoice },
              })
            ).updateInvoice;
      if (!result?.invoice) throw Error("保存に失敗しました");
      return result.invoice.rowId;
    },
    onSuccess: async () => {
      await invalidateCrmQueries(client, owner);
    },
  });
}
