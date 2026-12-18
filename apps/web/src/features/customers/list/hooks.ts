import { useCrmQuery, listNodes } from "../../../shared/queries";
import { CustomersDocument } from "../../../generated/graphql";

export type Customer = NonNullable<
  ReturnType<typeof useCustomers>["data"]
>[number];

export function useCustomers() {
  return useCrmQuery(
    CustomersDocument,
    {},
    ({ allCustomers, invoiceStats }) => {
      const stats = new Map(invoiceStats.map((row) => [row.customerId, row]));
      return listNodes(allCustomers, "顧客")
        .map((customer) => ({
          ...customer,
          stats: stats.get(customer.rowId),
        }))
        .sort((a, b) => a.company.localeCompare(b.company, "ja"));
    },
  );
}
