import { useState, useContext } from "react";
import { ListHeader, Link, Table, Button, Card } from "../../../shared/ui";
import { CustomerEditor } from "../components/CustomerEditor";
import { useCustomers, type Customer } from "./hooks";
import { Owner } from "../../../shared/owner";
import { InvoiceSummary } from "../../invoices/components/InvoiceSummary";
export function CustomerList() {
  const { data = [], isPending, error } = useCustomers(useContext(Owner));
  const [query, search] = useState("");
  const [editor, edit] = useState<Customer | null | undefined>(undefined);
  const rows = data.filter((r) =>
    [r.company, r.contact, r.email].some((v) =>
      v.toLowerCase().includes(query.toLowerCase().trim()),
    ),
  );
  return (
    <>
      <ListHeader
        title="顧客管理"
        action="顧客を追加"
        add={() => edit(null)}
        placeholder="会社名・氏名・メールで検索"
        query={query}
        search={search}
        summary={rows.length + "件"}
      />
      <Card>
        <div className="overflow-x-auto">
          <Table
            data={rows}
            idKey="id"
            hasHover
            columns={[
              {
                key: "company",
                header: "会社名",
                renderCell: (r) => (
                  <Link to="/customers/$id" params={{ id: r.rowId }}>
                    {r.company}
                  </Link>
                ),
              },
              { key: "contact", header: "担当者名" },
              { key: "email", header: "メールアドレス" },
              {
                key: "invoices",
                header: "請求書",
                renderCell: (r) => <InvoiceSummary items={r.invoices} />,
              },
              {
                key: "edit",
                header: "操作",
                renderCell: (r) => (
                  <Button
                    label="編集"
                    variant="secondary"
                    size="sm"
                    onClick={() => edit(r)}
                  />
                ),
              },
            ]}
          />
        </div>
        {!rows.length && (
          <p className="p-6">
            {isPending
              ? "読み込み中…"
              : error
                ? "顧客の取得に失敗しました"
                : "該当する顧客はいません"}
          </p>
        )}
      </Card>
      {editor !== undefined && (
        <CustomerEditor
          row={editor}
          hasInvoices={Boolean(editor?.invoices.length)}
          close={() => edit(undefined)}
          done={() => {
            edit(undefined);
            search("");
          }}
        />
      )}
    </>
  );
}
