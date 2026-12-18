import { DBOS } from "@dbos-inc/dbos-sdk";
import { invoiceReport, type InvoiceReport, type Owner } from "../contracts.ts";
import { summarize } from "./steps/summarize.ts";

export const queueName = invoiceReport.queueName;

export const runInvoiceReport: InvoiceReport = DBOS.registerWorkflow(
  async (owner: Owner) =>
    DBOS.runStep(() => summarize(owner), {
      name: "summarizeInvoices",
      retriesAllowed: true,
      maxAttempts: 3,
    }),
  { name: invoiceReport.workflowName },
);
