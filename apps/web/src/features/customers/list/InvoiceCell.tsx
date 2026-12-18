import { useContext, useState } from "react";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { Owner } from "../../../shared/owner";
import { InvoiceSummary } from "../../invoices/components/InvoiceSummary";
import { useCustomerInvoices } from "../../invoices/components/hooks";
import { yen } from "../../invoices/format";
import type { Customer } from "./hooks";

function Details({ customerId }: { customerId: string }) {
  const { data, isPending, error } = useCustomerInvoices(
    useContext(Owner),
    customerId,
  );
  if (isPending) return <p className="pt-3 text-sm">読み込み中…</p>;
  if (error) return <p role="alert">請求書を取得できませんでした</p>;
  if (!data.length) return <p className="pt-3 text-sm">請求書はありません</p>;
  return <InvoiceSummary items={data} />;
}

export function InvoiceCell({ stats }: Pick<Customer, "stats">) {
  const [open, setOpen] = useState(false);
  if (!stats) return "集計を取得できませんでした";
  if (!stats.invoiceCount)
    return <span className="text-slate-500">0件 / 0円</span>;
  return (
    <Collapsible
      isOpen={open}
      onOpenChange={setOpen}
      trigger={
        <span className="block py-1 tabular-nums">
          <span className="block text-sm font-semibold">
            {stats.invoiceCount}件 / {yen(stats.totalYen)}
          </span>
          <span className="mt-1 block text-xs font-normal text-slate-600">
            未承認 {stats.invoiceCount - stats.approvedCount}件　承認済み{" "}
            {stats.approvedCount}件
          </span>
        </span>
      }
    >
      {open && <Details customerId={stats.customerId} />}
    </Collapsible>
  );
}
