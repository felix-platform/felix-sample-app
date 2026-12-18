import { defineWorkflow } from "@felix/sdk";
import { invoiceReport } from "../contracts.ts";
import { runInvoiceReport } from "../invoices/invoiceReport.ts";
import { activeOwners } from "../db.ts";

export const dailyReport = defineWorkflow({
  workflowName: "dailyReport",
  queueName: invoiceReport.queueName,
  async run(ctx, scheduledAt: Date) {
    const owners = await ctx.step("activeOwners", activeOwners);
    for (const owner of owners) {
      const report = await runInvoiceReport(owner);
      ctx.info(JSON.stringify({ scheduledAt, owner, ...report }));
    }
  },
});
