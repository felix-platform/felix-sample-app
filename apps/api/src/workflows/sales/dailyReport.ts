import { DBOS } from "@dbos-inc/dbos-sdk";
import { runInvoiceReport } from "../invoices/invoiceReport.ts";
import { activeOwners } from "../db.ts";
export const dailyReport = DBOS.registerWorkflow(
  async (scheduledAt: Date) => {
    const owners = await DBOS.runStep(activeOwners, { name: "activeOwners" });
    for (const owner of owners) {
      const report = await runInvoiceReport(owner);
      DBOS.logger.info(JSON.stringify({ scheduledAt, owner, ...report }));
    }
  },
  { name: "dailyReport" },
);
