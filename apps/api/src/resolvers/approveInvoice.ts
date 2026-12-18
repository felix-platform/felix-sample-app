import { defineMutation, fieldsOf, nullable } from "@felix/sdk";
import { and, eq, isNull } from "drizzle-orm";
import { invoices } from "../db/invoices.ts";
import { prepareInvoice } from "../workflows/invoices/prepareInvoice.ts";

const f = fieldsOf(invoices);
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
    rowId: f.id,
    customerId: f.customerId,
    amount: f.amount,
    title: f.title,
    issuedOn: f.issuedOn,
  },
  returns: {
    success: "Boolean!",
    invoiceId: nullable(f.id),
    approvedBy: f.approvedBy,
    approvedAt: f.approvedAt,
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
