import { defineWorkflow } from "@felix/sdk";
import { invoiceReport } from "../invoices/invoiceReport.ts";

export const dailyReport = defineWorkflow({
  name: "dailyReport",
  queue: invoiceReport.queueName,
  async run(ctx, scheduledAt: Date) {
    const { activeOwners } = await import("../db.ts");
    const owners = await ctx.step("activeOwners", activeOwners);
    for (const owner of owners) {
      const report = await invoiceReport(owner);
      ctx.info(JSON.stringify({ scheduledAt, owner, ...report }));
    }
  },
});
