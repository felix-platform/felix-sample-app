import { queryOptions, type QueryClient } from "@tanstack/react-query";
import type { TypedDocumentNode } from "@graphql-typed-document-node/core";
import { getOperationAST } from "graphql";
import { api } from "./graphql.ts";

const resources = ["customers", "invoices"] as const;
type Resource = (typeof resources)[number];

export function queryFor<T, V extends Record<string, unknown>, Result>(
  resource: Resource,
  owner: string,
  document: TypedDocumentNode<T, V>,
  variables: NoInfer<V>,
  read: (data: T) => Result,
) {
  const name = getOperationAST(document)?.name?.value;
  if (!name) throw Error("GraphQL の操作名が必要です");
  return queryOptions({
    queryKey: [resource, owner, name, variables],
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

export async function invalidateCrmQueries(client: QueryClient, owner: string) {
  await Promise.all(
    resources.map((resource) =>
      client.invalidateQueries({ queryKey: [resource, owner] }),
    ),
  );
}
