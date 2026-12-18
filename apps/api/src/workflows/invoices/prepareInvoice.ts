import { loadInvoice } from "./steps/loadInvoice.ts";
import { writeDraft } from "./steps/writeDraft.ts";
import { defineWorkflow } from "@felix/sdk";

export const prepareInvoice = defineWorkflow({
  name: "prepareInvoice",
  queue: "crm-invoices",
  async run(ctx, id: string, owner: string) {
    const invoice = await ctx.asUser(
      owner,
      (db) => loadInvoice(db, id, owner),
      { name: "loadInvoice" },
    );
    await ctx.step("writeDraft", () => writeDraft(invoice), { maxAttempts: 3 });
  },
  workflowId: (id) => "prepare-invoice-" + id,
});
