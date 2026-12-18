import { GraphQLClient } from "graphql-request";

export const api = new GraphQLClient(
  new URL("/graphql", window.location.origin).href,
  {
    credentials: "same-origin",
    fetch: async (...args) => {
      const response = await window.fetch(...args);
      if (response.status === 401) window.location.replace("/");
      return response;
    },
  },
);
