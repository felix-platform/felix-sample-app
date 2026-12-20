import { auth } from "./auth";
import { GraphQLClient } from "graphql-request";

export const api = new GraphQLClient(
  new URL("/graphql", window.location.origin).href,
  {
    fetch: async (...args) => {
      const response = await auth.fetch(...args);
      if (response.status === 401) window.location.replace("/");
      return response;
    },
  },
);
