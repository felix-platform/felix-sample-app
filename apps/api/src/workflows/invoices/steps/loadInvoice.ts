import { customers } from "../../../db/customers.ts";
import { invoices } from "../../../db/invoices.ts";
import type { Owner } from "../../contracts.ts";
import { and, eq, isNotNull } from "drizzle-orm";
import { asOwner } from "../../db.ts";

export function loadInvoice(id: string, owner: Owner) {
  return asOwner(owner, async (tx) => {
    const [invoice] = await tx
      .select({
        id: invoices.id,
        title: invoices.title,
        amount: invoices.amount,
        issuedOn: invoices.issuedOn,
        company: customers.company,
        contact: customers.contact,
        email: customers.email,
      })
      .from(invoices)
      .innerJoin(customers, eq(invoices.customerId, customers.id))
      .where(
        and(
          eq(invoices.id, id),
          isNotNull(invoices.approvedAt),
          eq(invoices.approvedBy, owner),
        ),
      );
    if (!invoice) throw new Error("Approved invoice not found");
    return invoice;
  });
}
export type Invoice = Awaited<ReturnType<typeof loadInvoice>>;
