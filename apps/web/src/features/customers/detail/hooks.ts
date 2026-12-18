import { queryFor } from "../../../shared/queries";
import { useQuery } from "@tanstack/react-query";
import { normalize } from "../normalize";
import { CustomerDetailDocument } from "../../../generated/graphql";

export function useCustomer(owner: string, rowId: string) {
  return useQuery(
    queryFor(
      "customers",
      owner,
      CustomerDetailDocument,
      { rowId },
      ({ customerByRowId }) => customerByRowId && normalize(customerByRowId),
    ),
  );
}
