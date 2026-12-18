import { defineWorkflow } from "@felix/sdk";

export const prepareInvoice = defineWorkflow({
  name: "prepareInvoice",
  queue: "crm-invoices",
  async run(ctx, id: string, owner: string) {
    const { loadInvoice } = await import("./steps/loadInvoice.ts");
    const { writeDraft } = await import("./steps/writeDraft.ts");
    const invoice = await ctx.step("loadInvoice", () => loadInvoice(id, owner));
    await ctx.step("writeDraft", () => writeDraft(invoice), { maxAttempts: 3 });
  },
  workflowId: (id) => "prepare-invoice-" + id,
});
