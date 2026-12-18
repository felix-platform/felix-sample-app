import { DBOS } from "@dbos-inc/dbos-sdk";
import { prepareInvoice, type PrepareInvoice } from "../contracts.ts";
import { loadInvoice } from "./steps/loadInvoice.ts";
import { writeDraft } from "./steps/writeDraft.ts";

export const queueName = prepareInvoice.queueName;

DBOS.registerWorkflow(
  async (...[id, owner]: Parameters<PrepareInvoice>) => {
    const invoice = await DBOS.runStep(() => loadInvoice(id, owner), {
      name: "loadInvoice",
    });
    await DBOS.runStep(() => writeDraft(invoice), {
      name: "writeDraft",
      retriesAllowed: true,
      maxAttempts: 3,
    });
  },
  { name: prepareInvoice.workflowName },
);
