import { InvoiceEditor } from "../../invoices/components/InvoiceEditor";
import { useContext, useState } from "react";
import { Link, Card, Heading, Button } from "../../../shared/ui";
import { useParams } from "@tanstack/react-router";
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
                {adding && (
                  <InvoiceEditor
                    customerId={id}
                    close={() => setAdding(false)}
                  />
                )}
                <InvoiceSummary expanded items={r.invoices} />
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
