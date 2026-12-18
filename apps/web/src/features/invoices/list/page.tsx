import { useContext, useState } from "react";
import {
  ListHeader,
  Link,
  Table,
  ApprovalBadge,
  Card,
} from "../../../shared/ui";
import { Owner } from "../../../shared/owner";
import { InvoiceEditor } from "../components/InvoiceEditor";
import { useInvoices } from "./hooks";
export function InvoiceList() {
  const { data = [], isPending, error } = useInvoices(useContext(Owner));
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const rows = data.filter((i) =>
    [i.title, i.customerByCustomerId?.company].some((s) =>
      s?.toLowerCase().includes(search.trim().toLowerCase()),
    ),
  );
  return (
    <>
      <ListHeader
        title="請求書一覧"
        action="請求書を登録"
        add={() => setAdding(true)}
        placeholder="件名・請求先で検索"
        query={search}
        search={setSearch}
        summary={
          rows.length +
          "件　合計 " +
          rows.reduce((sum, i) => sum + i.amount, 0).toLocaleString("ja-JP") +
          "円"
        }
      />
      <Card>
        <div className="overflow-x-auto">
          <Table
            data={rows}
            idKey="id"
            hasHover
            columns={[
              { key: "issuedOn", header: "発行日" },
              {
                key: "title",
                header: "件名",
                renderCell: (i) => (
                  <Link to="/invoices/$id" params={{ id: i.rowId }}>
                    {i.title}
                  </Link>
                ),
              },
              {
                key: "company",
                header: "請求先",
                renderCell: (i) => (
                  <Link to="/customers/$id" params={{ id: i.customerId }}>
                    {i.customerByCustomerId?.company}
                  </Link>
                ),
              },
              {
                key: "amount",
                header: "請求金額",
                renderCell: (i) => i.amount.toLocaleString("ja-JP") + "円",
              },
              {
                key: "approvedAt",
                header: "承認状況",
                renderCell: (i) => <ApprovalBadge at={i.approvedAt} />,
              },
            ]}
          />
        </div>
        {!rows.length && (
          <p className="p-6">
            {isPending
              ? "読み込み中…"
              : error
                ? "請求書を取得できませんでした"
                : "該当する請求書はありません"}
          </p>
        )}
      </Card>
      {adding && <InvoiceEditor close={() => setAdding(false)} />}
    </>
  );
}
