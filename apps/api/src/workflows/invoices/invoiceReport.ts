import { summarize } from "./steps/summarize.ts";
import { defineWorkflow } from "@felix/sdk";

export const invoiceReport = defineWorkflow({
  name: "invoiceReport",
  queue: "crm-reports",
  async run(ctx, owner: string) {
    return ctx.asUser(owner, summarize, {
      name: "summarizeInvoices",
      maxAttempts: 3,
    });
  },
});
