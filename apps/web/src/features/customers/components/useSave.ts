import { useInvalidateCrmQueries } from "../../../shared/queries";
import { useMutation } from "@tanstack/react-query";
import { api } from "../../../shared/graphql";
import {
  CreateCustomerDocument,
  UpdateCustomerDocument,
  DeleteCustomerDocument,
  type CreateCustomerMutationVariables,
  type UpdateCustomerMutationVariables,
  type DeleteCustomerMutationVariables,
} from "../../../generated/graphql";

type Change =
  | ({ action: "createCustomer" } & CreateCustomerMutationVariables)
  | ({ action: "updateCustomer" } & UpdateCustomerMutationVariables)
  | ({ action: "deleteCustomer" } & DeleteCustomerMutationVariables);

export function useSave(done: () => void) {
  const invalidate = useInvalidateCrmQueries();
  return useMutation({
    mutationFn: async (change: Change) => {
      switch (change.action) {
        case "createCustomer":
          if (
            (await api.request(CreateCustomerDocument, { input: change.input }))
              .createCustomer?.customer?.rowId
          )
            return;
          break;
        case "updateCustomer":
          if (
            (await api.request(UpdateCustomerDocument, { input: change.input }))
              .updateCustomerByRowId?.customer?.rowId === change.input.rowId
          )
            return;
          break;
        case "deleteCustomer":
          if (
            (await api.request(DeleteCustomerDocument, { input: change.input }))
              .deleteCustomerByRowId?.customer?.rowId === change.input.rowId
          )
            return;
      }
      throw Error("対象の顧客が見つかりません");
    },
    onSuccess: async () => {
      await invalidate();
      done();
    },
  });
}
