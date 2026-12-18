import { defineWorkflow } from "@felix/sdk";

export const invoiceReport = defineWorkflow({
  name: "invoiceReport",
  queue: "crm-reports",
  async run(ctx, owner: string) {
    const { summarize } = await import("./steps/summarize.ts");
    return ctx.step("summarizeInvoices", () => summarize(owner), {
      maxAttempts: 3,
    });
  },
});
