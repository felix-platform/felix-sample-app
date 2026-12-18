import { DBOS } from "@dbos-inc/dbos-sdk";
import { invoiceReport } from "../workflows/contracts.ts";
import { dailyReport } from "../workflows/sales/dailyReport.ts";

export async function registerSchedules() {
  for (const entry of await DBOS.listSchedules()) {
    if (
      ["daily-invoices-sato", "daily-invoices-ito"].includes(entry.scheduleName)
    )
      await DBOS.deleteSchedule(entry.scheduleName);
  }
  await DBOS.applySchedules([
    {
      scheduleName: "daily-invoices",
      workflowFn: dailyReport,
      schedule: "0 9 * * *",
      cronTimezone: "Asia/Tokyo",
      context: null,
      queueName: invoiceReport.queueName,
    },
  ]);
}
