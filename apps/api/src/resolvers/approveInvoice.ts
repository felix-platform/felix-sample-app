import {
  isOwner,
  prepareInvoice,
  type PrepareInvoice,
} from "../workflows/contracts.ts";
import { and, eq, isNull } from "drizzle-orm";
import { context } from "postgraphile/grafast";
import { invoices } from "../db/invoices.ts";
import { transactionDb } from "@felix/engine";
import { extendSchema } from "postgraphile/utils";
import { sideEffectWithPgClient } from "postgraphile/@dataplan/pg";

export const ApproveInvoicePlugin = extendSchema(({ pgResources }) => ({
  typeDefs: `
    input ApproveInvoiceInput {
      rowId: UUID!
      customerId: UUID!
      amount: Int!
      title: String!
      issuedOn: Date!
    }
    extend type Mutation {
      approveInvoice(input: ApproveInvoiceInput!): Boolean!
    }
  `,
  objects: {
    Mutation: {
      plans: {
        approveInvoice(_, args) {
          return sideEffectWithPgClient(
            pgResources.invoices.executor,
            [args.getRaw("input"), context()],
            async (client, [input, ctx]) => {
              const owner = ctx.pgSettings?.["app.owner"];
              const { dbos } = ctx;
              if (!dbos || !isOwner(owner)) return false;

              try {
                return await client.withTransaction(async (tx) => {
                  const db = transactionDb(tx);

                  const updated = await db
                    .update(invoices)
                    .set({ approvedAt: new Date(), approvedBy: owner })
                    .where(
                      and(
                        eq(invoices.id, input.rowId),
                        isNull(invoices.approvedAt),
                        eq(invoices.customerId, input.customerId),
                        eq(invoices.amount, input.amount),
                        eq(invoices.title, input.title),
                        eq(invoices.issuedOn, input.issuedOn),
                      ),
                    )
                    .returning({ id: invoices.id });
                  if (!updated.length) return false;
                  const id = updated[0].id;
                  await dbos.enqueueInTransaction<PrepareInvoice>(
                    tx.rawClient,
                    { ...prepareInvoice, workflowID: "prepare-invoice-" + id },
                    id,
                    owner,
                  );
                  return true;
                });
              } catch (error) {
                const cause =
                  error instanceof Error ? (error.cause ?? error) : error;
                if (
                  cause instanceof Error &&
                  "code" in cause &&
                  cause.code === "42501"
                )
                  return false;
                throw error;
              }
            },
          );
        },
      },
    },
  },
}));
