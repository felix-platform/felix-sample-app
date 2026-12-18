import { useCrmQuery, useInvalidateCrmQueries } from "../../../shared/queries";
import { useMutation } from "@tanstack/react-query";
import {
  InvoiceDetailDocument,
  ApproveInvoiceDocument,
  type ApproveInvoiceInput,
} from "../../../generated/graphql";
import { api } from "../../../shared/graphql";

export function useInvoice(rowId: string) {
  return useCrmQuery(
    InvoiceDetailDocument,
    { rowId },
    ({ invoiceByRowId }) => invoiceByRowId,
  );
}

export function useApproveInvoice() {
  const invalidate = useInvalidateCrmQueries();
  return useMutation({
    mutationFn: async (input: ApproveInvoiceInput) => {
      const { approveInvoice: result } = await api.request(
        ApproveInvoiceDocument,
        { input },
      );
      if (
        !result.success ||
        result.invoiceId !== input.rowId ||
        result.approvedBy == null ||
        result.approvedAt == null
      )
        throw Error("承認できませんでした");
      return result;
    },
    onSettled: (result) => {
      const refresh = invalidate();
      if (!result) return refresh;
    },
  });
}
