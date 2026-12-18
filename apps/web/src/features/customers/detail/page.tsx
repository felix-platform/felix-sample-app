import { InvoiceEditor } from "../../invoices/components/InvoiceEditor";
import { useContext, useState } from "react";
import { Link, Card, Heading, Button } from "../../../shared/ui";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { useParams } from "@tanstack/react-router";
import { InvoiceStats } from "./InvoiceStats";
import { useCustomer } from "./hooks";
import { Owner } from "../../../shared/owner";
import { InvoiceSummary } from "../../invoices/components/InvoiceSummary";
export function CustomerDetail() {
  const [adding, setAdding] = useState(false);
  const { id } = useParams({ from: "/customers/$id" });
  const { data: r, isPending, error } = useCustomer(useContext(Owner), id);
  return (
    <>
      <Link to="/">← 顧客一覧</Link>
      <div className="mt-5">
        <Card>
          <div className="p-5">
            {r ? (
              <>
                <Heading level={1}>{r.company}</Heading>
                <p className="my-4">
                  {r.contact}　{r.email}
                </p>
                <div className="flex items-center justify-between border-t border-slate-200 pt-5 mb-3">
                  <Heading level={2}>請求書</Heading>
                  <Button
                    label="請求書を登録"
                    variant="primary"
                    onClick={() => setAdding(true)}
                  />
                </div>
                <InvoiceStats stats={r.stats} />
                {adding && (
                  <InvoiceEditor
                    customerId={id}
                    close={() => setAdding(false)}
                  />
                )}
                {r.invoices.length ? (
                  <Collapsible key={id} defaultIsOpen trigger="請求明細">
                    <InvoiceSummary items={r.invoices} />
                  </Collapsible>
                ) : (
                  <p className="py-6 text-center text-sm text-slate-500">
                    請求書はまだありません
                  </p>
                )}
              </>
            ) : isPending ? (
              "読み込み中…"
            ) : error ? (
              "顧客の取得に失敗しました"
            ) : (
              "顧客が見つかりません"
            )}
          </div>
        </Card>
      </div>
    </>
  );
}
