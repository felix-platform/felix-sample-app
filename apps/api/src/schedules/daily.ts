import { defineSchedule } from "@felix/sdk";
import { dailyReport } from "../workflows/sales/dailyReport.ts";

export default defineSchedule({
  name: "daily-invoices",
  cron: "0 9 * * *",
  timezone: "Asia/Tokyo",
  workflow: dailyReport,
  replaces: ["daily-invoices-sato", "daily-invoices-ito"],
});
