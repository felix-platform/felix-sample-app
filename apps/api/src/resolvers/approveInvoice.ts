import { defineMutation } from "@felix/sdk";
import { and, eq, isNull } from "drizzle-orm";
import { invoices } from "../db/invoices.ts";
import { prepareInvoice, type PrepareInvoice } from "../workflows/contracts.ts";

export default defineMutation({
  name: "approveInvoice",
  table: "invoices",
  input: {
    rowId: "UUID!",
    customerId: "UUID!",
    amount: "Int!",
    title: "String!",
    issuedOn: "Date!",
  },
  returns: "Boolean!",
  onForbidden: () => false,
  async resolve(input, ctx) {
    const [invoice] = await ctx.db
      .update(invoices)
      .set({ approvedAt: new Date(), approvedBy: ctx.user.id })
      .where(
        and(
          eq(invoices.id, input.rowId),
          isNull(invoices.approvedAt),
          eq(invoices.customerId, input.customerId),
          eq(invoices.amount, input.amount),
          eq(invoices.title, input.title),
          eq(invoices.issuedOn, input.issuedOn),
        ),
      )
      .returning({ id: invoices.id });
    if (!invoice) return false;

    await ctx.enqueue<PrepareInvoice>(
      { ...prepareInvoice, workflowID: "prepare-invoice-" + invoice.id },
      invoice.id,
      ctx.user.id,
    );
    return true;
  },
});
