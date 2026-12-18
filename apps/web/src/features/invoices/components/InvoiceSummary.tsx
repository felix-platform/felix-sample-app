import { Link, ApprovalBadge } from "../../../shared/ui";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import type { InvoiceSummaryFragment } from "../../../generated/graphql";
const yen = (n: number) => n.toLocaleString("ja-JP") + "円";
export function InvoiceSummary({
  items,
  expanded = false,
}: {
  items: InvoiceSummaryFragment[];
  expanded?: boolean;
}) {
  if (!items.length) return "なし";
  return (
    <Collapsible
      defaultIsOpen={expanded}
      trigger={
        items.length + "件 / " + yen(items.reduce((n, i) => n + i.amount, 0))
      }
    >
      {items
        .toSorted((a, b) => b.issuedOn.localeCompare(a.issuedOn))
        .map((i) => (
          <div key={i.id} className="mt-3">
            <time className="block text-slate-500 text-xs">{i.issuedOn}</time>
            <Link to="/invoices/$id" params={{ id: i.rowId }}>
              {i.title}
            </Link>
            　{yen(i.amount)} <ApprovalBadge at={i.approvedAt} />
          </div>
        ))}
    </Collapsible>
  );
}
