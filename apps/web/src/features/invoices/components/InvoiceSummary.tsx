import { Link, ApprovalBadge } from "../../../shared/ui";
import type { InvoiceSummaryFragment } from "../../../generated/graphql";
import { yen } from "../format";

export function InvoiceSummary({ items }: { items: InvoiceSummaryFragment[] }) {
  return (
    <ul className="divide-y divide-slate-200">
      {items
        .toSorted((a, b) => b.issuedOn.localeCompare(a.issuedOn))
        .map((i) => (
          <li
            key={i.rowId}
            className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 py-3"
          >
            <div className="min-w-0 break-words">
              <time className="block text-slate-500 text-xs mb-1">
                {i.issuedOn}
              </time>
              <Link to="/invoices/$id" params={{ id: i.rowId }}>
                {i.title}
              </Link>
            </div>
            <div className="flex items-center gap-3 text-sm tabular-nums">
              {yen(i.amount)} <ApprovalBadge at={i.approvedAt} />
            </div>
          </li>
        ))}
    </ul>
  );
}
