import { definePermissions } from "@felix/sdk";
export const permissions = definePermissions({
  table: "customers",
  rules: ({ sql, record, user }) => ({
    scope: { name: "own_customers", using: sql`${record.owner} = ${user.id}` },
  }),
});
