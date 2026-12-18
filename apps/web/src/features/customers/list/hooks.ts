import { queryFor, listNodes } from "../../../shared/queries";
import { useQuery } from "@tanstack/react-query";
import { normalize } from "../normalize";
import { CustomersDocument } from "../../../generated/graphql";

export type Customer = NonNullable<
  ReturnType<typeof useCustomers>["data"]
>[number];

export function useCustomers(owner: string) {
  return useQuery(
    queryFor("customers", owner, CustomersDocument, {}, ({ allCustomers }) =>
      listNodes(allCustomers, "顧客")
        .map(normalize)
        .sort((a, b) => a.company.localeCompare(b.company, "ja")),
    ),
  );
}
