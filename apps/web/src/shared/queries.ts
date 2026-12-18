import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { TypedDocumentNode } from "@graphql-typed-document-node/core";
import { getOperationAST } from "graphql";
import { useContext } from "react";
import { Owner } from "./owner";
import { api } from "./graphql.ts";

export function useCrmQuery<T, V extends Record<string, unknown>, Result>(
  document: TypedDocumentNode<T, V>,
  variables: NoInfer<V>,
  read: (data: T) => Result,
) {
  const owner = useContext(Owner);
  const name = getOperationAST(document)?.name?.value;
  if (!name) throw Error("GraphQL の操作名が必要です");
  return useQuery({
    queryKey: ["crm", owner, name, variables],
    queryFn: async ({ signal }) => {
      const data = await api.request<T, Record<string, unknown>>({
        document,
        variables,
        signal,
      });
      return read(data);
    },
  });
}

export function listNodes<T>(
  connection: { nodes: (T | null)[] } | null | undefined,
  label: string,
) {
  if (!connection) throw Error(label + "を取得できませんでした");
  return connection.nodes.filter((row) => row !== null);
}

export function useInvalidateCrmQueries() {
  const owner = useContext(Owner);
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: ["crm", owner] });
}
