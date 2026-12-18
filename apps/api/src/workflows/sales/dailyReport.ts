import { defineWorkflow } from "@felix/sdk";
import { invoiceReport } from "../invoices/invoiceReport.ts";

export const dailyReport = defineWorkflow({
  name: "dailyReport",
  queue: invoiceReport.queue,
  async run(ctx, scheduledAt: Date) {
    const owners = await ctx.activeUserIds("activeOwners");
    for (const owner of owners) {
      const report = await invoiceReport(owner);
      ctx.info(JSON.stringify({ scheduledAt, owner, ...report }));
    }
  },
});
