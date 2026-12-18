import {
  useCrmQuery,
  listNodes,
  useInvalidateCrmQueries,
} from "../../../shared/queries";
import { useMutation } from "@tanstack/react-query";
import { api } from "../../../shared/graphql";
import {
  CustomerInvoicesDocument,
  CreateInvoiceDocument,
  UpdateInvoiceDocument,
  DeleteInvoiceDocument,
  InvoiceCustomersDocument,
  type InvoiceInput,
} from "../../../generated/graphql";

export function useCustomerInvoices(customerId: string) {
  return useCrmQuery(
    CustomerInvoicesDocument,
    { customerId },
    ({ allInvoices }) => listNodes(allInvoices, "請求書"),
  );
}

export function useInvoiceCustomers() {
  return useCrmQuery(InvoiceCustomersDocument, {}, ({ allCustomers }) =>
    listNodes(allCustomers, "顧客").sort((a, b) =>
      a.company.localeCompare(b.company, "ja"),
    ),
  );
}

type Change =
  | { action: "create"; invoice: InvoiceInput }
  | { action: "update"; rowId: string; invoice: InvoiceInput }
  | { action: "delete"; rowId: string };

export function useInvoiceChange() {
  const invalidate = useInvalidateCrmQueries();
  return useMutation({
    mutationFn: async (change: Change) => {
      if (change.action === "delete") {
        const { deleteInvoiceByRowId } = await api.request(
          DeleteInvoiceDocument,
          {
            input: { rowId: change.rowId },
          },
        );
        if (deleteInvoiceByRowId?.invoice?.rowId !== change.rowId)
          throw Error("削除に失敗しました");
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
                input: { rowId: change.rowId, invoicePatch: change.invoice },
              })
            ).updateInvoiceByRowId;
      const rowId = result?.invoice?.rowId;
      if (!rowId || (change.action === "update" && rowId !== change.rowId))
        throw Error("保存に失敗しました");
      return rowId;
    },
    onSuccess: invalidate,
  });
}
