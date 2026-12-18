import type { CustomerDetailQuery } from "../../../generated/graphql";
import { yen } from "../../invoices/format";

export function InvoiceStats({
  stats,
}: {
  stats: CustomerDetailQuery["invoiceStats"][number];
}) {
  const total = BigInt(stats.totalYen);
  const approved = BigInt(stats.approvedYen);
  const metrics = [
    {
      label: "請求総額",
      amount: total,
      count: stats.invoiceCount,
      color: "bg-indigo-500",
    },
    {
      label: "未承認",
      amount: total - approved,
      count: stats.invoiceCount - stats.approvedCount,
      color: "bg-amber-500",
    },
    {
      label: "承認済み",
      amount: approved,
      count: stats.approvedCount,
      color: "bg-emerald-500",
    },
  ];
  return (
    <dl
      aria-label="請求書集計"
      className="mb-3 grid divide-y divide-slate-200 rounded-xl bg-slate-50 sm:grid-cols-3 sm:divide-x sm:divide-y-0"
    >
      {metrics.map(({ label, amount, count, color }) => (
        <div
          key={label}
          className="flex items-center justify-between gap-3 px-4 py-3 sm:block sm:py-4"
        >
          <dt className="flex shrink-0 items-center gap-2 text-sm text-slate-600">
            <span className={"size-2 rounded-full " + color} />
            {label}
          </dt>
          <dd className="flex flex-wrap items-baseline justify-end gap-x-3 tabular-nums sm:mt-2 sm:justify-start">
            <span className="break-all text-lg font-semibold text-slate-950 sm:text-xl">
              {yen(amount)}
            </span>
            <span className="text-sm text-slate-600">
              {count.toLocaleString("ja-JP")}件
            </span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
