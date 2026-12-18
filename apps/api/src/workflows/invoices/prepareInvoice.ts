import { defineWorkflow } from "@felix/sdk";
import { prepareInvoice, type PrepareInvoice } from "../contracts.ts";
import { loadInvoice } from "./steps/loadInvoice.ts";
import { writeDraft } from "./steps/writeDraft.ts";

export default defineWorkflow({
  ...prepareInvoice,
  async run(ctx, ...[id, owner]: Parameters<PrepareInvoice>) {
    const invoice = await ctx.step("loadInvoice", () => loadInvoice(id, owner));
    await ctx.step("writeDraft", () => writeDraft(invoice), { maxAttempts: 3 });
  },
});
