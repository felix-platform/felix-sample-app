import { useContext, useState, useSyncExternalStore } from "react";
import { pixel, proportional } from "@astryxdesign/core/Table";
import { ListHeader, Link, Table, Button, Card } from "../../../shared/ui";
import { CustomerEditor } from "../components/CustomerEditor";
import { useCustomers, type Customer } from "./hooks";
import { Owner } from "../../../shared/owner";
import { InvoiceCell } from "./InvoiceCell";

const compact = window.matchMedia("(width < 48rem)");
function subscribe(onChange: () => void) {
  compact.addEventListener("change", onChange);
  return () => compact.removeEventListener("change", onChange);
}

function companyLink(row: Customer) {
  return (
    <Link to="/customers/$id" params={{ id: row.rowId }}>
      {row.company}
    </Link>
  );
}

export function CustomerList() {
  const { data = [], isPending, error } = useCustomers(useContext(Owner));
  const [query, search] = useState("");
  const [editor, edit] = useState<Customer | null | undefined>(undefined);
  const isCompact = useSyncExternalStore(subscribe, () => compact.matches);
  const rows = data.filter((r) =>
    [r.company, r.contact, r.email].some((v) =>
      v.toLowerCase().includes(query.toLowerCase().trim()),
    ),
  );
  function editButton(row: Customer) {
    return (
      <Button
        label="編集"
        variant="secondary"
        size="sm"
        onClick={() => edit(row)}
      />
    );
  }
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
        {!rows.length ? (
          <p className="p-6">
            {isPending
              ? "読み込み中…"
              : error
                ? "顧客の取得に失敗しました"
                : "該当する顧客はいません"}
          </p>
        ) : isCompact ? (
          <ul className="divide-y divide-slate-200">
            {rows.map((row) => (
              <li key={row.rowId} className="p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 wrap-anywhere font-semibold">
                    {companyLink(row)}
                  </div>
                  {editButton(row)}
                </div>
                <p className="mt-1 mb-3 wrap-anywhere text-sm text-slate-600">
                  {row.contact}　{row.email}
                </p>
                <div className="rounded-lg bg-slate-50 px-3 py-2">
                  <p className="text-xs text-slate-600">請求書</p>
                  <InvoiceCell stats={row.stats} />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <Table
            data={rows}
            idKey="id"
            hasHover
            columns={[
              { key: "company", header: "会社名", renderCell: companyLink },
              { key: "contact", header: "担当者名" },
              {
                key: "email",
                header: "メールアドレス",
                width: proportional(1.4, { minWidth: 184 }),
              },
              {
                key: "invoices",
                header: "請求書",
                width: proportional(1.6, { minWidth: 200 }),
                renderCell: (r) => (
                  <InvoiceCell key={r.rowId} stats={r.stats} />
                ),
              },
              {
                key: "edit",
                header: "操作",
                width: pixel(84),
                renderCell: editButton,
              },
            ]}
          />
        )}
      </Card>
      {editor !== undefined && (
        <CustomerEditor
          row={editor}
          hasInvoices={editor !== null && editor.stats?.invoiceCount !== 0}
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
