import { useCrmQuery, listNodes } from "../../../shared/queries";
import { CustomerDetailDocument } from "../../../generated/graphql";

export function useCustomer(rowId: string) {
  return useCrmQuery(
    CustomerDetailDocument,
    { rowId },
    ({ customerByRowId: customer, invoiceStats: [stats] }) => {
      if (!customer || !stats) return null;
      return {
        ...customer,
        stats,
        invoices: listNodes(customer.invoicesByCustomerId, "請求書"),
      };
    },
  );
}
