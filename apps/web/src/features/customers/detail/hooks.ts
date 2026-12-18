import { queryFor, listNodes } from "../../../shared/queries";
import { useQuery } from "@tanstack/react-query";
import { CustomerDetailDocument } from "../../../generated/graphql";

export function useCustomer(owner: string, rowId: string) {
  return useQuery(
    queryFor(
      "customers",
      owner,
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
    ),
  );
}
