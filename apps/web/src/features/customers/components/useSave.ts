import { invalidateCrmQueries } from "../../../shared/queries";
import { useMutation, useQueryClient } from "@tanstack/react-query";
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

export function useSave(owner: string, done: () => void) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (change: Change) => {
      switch (change.action) {
        case "createCustomer":
          if (
            (await api.request(CreateCustomerDocument, { input: change.input }))
              .createCustomer
          )
            return;
          break;
        case "updateCustomer":
          if (
            (await api.request(UpdateCustomerDocument, { input: change.input }))
              .updateCustomer
          )
            return;
          break;
        case "deleteCustomer":
          if (
            (await api.request(DeleteCustomerDocument, { input: change.input }))
              .deleteCustomer
          )
            return;
      }
      throw Error("対象の顧客が見つかりません");
    },
    onSuccess: async () => {
      await invalidateCrmQueries(client, owner);
      done();
    },
  });
}
