import { queryFor, listNodes } from "../../../shared/queries";
import { useQuery } from "@tanstack/react-query";
import { CustomersDocument } from "../../../generated/graphql";

export type Customer = NonNullable<
  ReturnType<typeof useCustomers>["data"]
>[number];

export function useCustomers(owner: string) {
  return useQuery(
    queryFor(
      "customers",
      owner,
      CustomersDocument,
      {},
      ({ allCustomers, invoiceStatsByCustomer }) => {
        const stats = new Map(
          invoiceStatsByCustomer.map((row) => [row.customerId, row]),
        );
        return listNodes(allCustomers, "顧客")
          .map((customer) => ({
            ...customer,
            stats: stats.get(customer.rowId),
          }))
          .sort((a, b) => a.company.localeCompare(b.company, "ja"));
      },
    ),
  );
}
