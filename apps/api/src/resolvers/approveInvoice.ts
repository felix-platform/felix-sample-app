import { defineMutation, nullable } from "@felix/sdk";
import { and, eq, isNull } from "drizzle-orm";
import { invoices } from "../db/schema/invoices.ts";
import { prepareInvoice } from "../workflows/invoices/prepareInvoice.ts";

const notApproved = {
  success: false,
  invoiceId: null,
  approvedBy: null,
  approvedAt: null,
};

export default defineMutation({
  name: "approveInvoice",
  table: "invoices",
  input: {
    rowId: invoices.id,
    customerId: invoices.customerId,
    amount: invoices.amount,
    title: invoices.title,
    issuedOn: invoices.issuedOn,
  },
  returns: {
    success: "Boolean!",
    invoiceId: nullable(invoices.id),
    approvedBy: invoices.approvedBy,
    approvedAt: invoices.approvedAt,
  },
  onForbidden: () => notApproved,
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
      .returning({
        id: invoices.id,
        approvedBy: invoices.approvedBy,
        approvedAt: invoices.approvedAt,
      });
    if (!invoice) return notApproved;
    if (invoice.approvedAt == null || invoice.approvedBy == null)
      throw Error("更新した請求書の承認情報を取得できませんでした");

    await ctx.enqueue(prepareInvoice, invoice.id, ctx.user.id);
    return {
      success: true,
      invoiceId: invoice.id,
      approvedBy: invoice.approvedBy,
      approvedAt: invoice.approvedAt.toISOString(),
    };
  },
});
