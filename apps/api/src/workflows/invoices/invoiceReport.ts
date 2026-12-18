import { defineWorkflow } from "@felix/sdk";
import { invoiceReport, type InvoiceReport, type Owner } from "../contracts.ts";
import { summarize } from "./steps/summarize.ts";

export const runInvoiceReport: InvoiceReport = defineWorkflow({
  ...invoiceReport,
  async run(ctx, owner: Owner) {
    return ctx.step("summarizeInvoices", () => summarize(owner), {
      maxAttempts: 3,
    });
  },
});
