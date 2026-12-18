import { definePermissions } from "@felix/sdk";
export const permissions = definePermissions({
  table: "invoices",
  rules({ sql, record, user }) {
    const pending = sql`${record.approvedAt} is null and ${record.approvedBy} is null`;
    return {
      scope: {
        name: "own_invoices",
        using: sql`exists (select 1 from crm.customers c where c.id = ${record.customerId})`,
      },
      insert: { name: "pending_insert", withCheck: pending },
      update: {
        name: "pending_update",
        using: pending,
        withCheck: pending,
        actions: {
          Approve: {
            allow: sql`${user.role} = 'ADMIN'`,
            withCheck: sql`${record.approvedBy} = ${user.id} and ${record.approvedAt} is not null`,
          },
        },
      },
      delete: {
        name: "pending_delete",
        using: sql`${record.approvedAt} is null`,
      },
    };
  },
});
