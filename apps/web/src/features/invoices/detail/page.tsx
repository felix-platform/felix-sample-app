import { useState, useContext } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { useNavigate, useParams } from "@tanstack/react-router";
import {
  AlertDialog,
  ApprovalBadge,
  Button,
  Card,
  Heading,
  Link,
} from "../../../shared/ui";
import { Owner } from "../../../shared/owner";
import { InvoiceEditor } from "../components/InvoiceEditor";
import { useInvoiceChange } from "../components/hooks";
import { useInvoice, useApproveInvoice } from "./hooks";
import type { ApproveInvoiceInput } from "../../../generated/graphql";

export function InvoiceDetail() {
  const { id } = useParams({ from: "/invoices/$id" });
  const owner = useContext(Owner);
  const navigate = useNavigate();
  const { data: invoice, isPending, error } = useInvoice(owner, id);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [review, setReview] = useState<
    (ApproveInvoiceInput & { company: string }) | null
  >(null);
  const change = useInvoiceChange(owner);
  const approval = useApproveInvoice(owner);
  const confirmed =
    approval.data?.invoiceId === invoice?.rowId ? approval.data : undefined;
  const approvalInfo = confirmed ?? invoice;
  const busy = approval.isPending || change.isPending;
  function remove() {
    if (invoice)
      change.mutate(
        { action: "delete", id: invoice.id },
        { onSuccess: () => navigate({ to: "/invoices", replace: true }) },
      );
  }
  function approve() {
    if (!review) return;
    const { company, ...input } = review;
    approval.mutate(input);
    setReview(null);
  }
  return (
    <div className="grid gap-5">
      <Link to="/invoices">← 請求書一覧</Link>
      <Card>
        <div className="p-6">
          {invoice ? (
            <>
              <div className="flex items-center gap-3 flex-wrap">
                <Heading level={1} type="display-3">
                  {invoice.title}
                </Heading>
                <ApprovalBadge at={approvalInfo?.approvedAt ?? null} />
              </div>
              <p className="text-slate-500 mt-2">発行日　{invoice.issuedOn}</p>
              <dl className="my-6 border-y border-slate-200 py-6 grid gap-5 sm:grid-cols-2">
                <div>
                  <dt className="text-slate-500 mb-2">請求先</dt>
                  <dd>
                    <Link
                      to="/customers/$id"
                      params={{ id: invoice.customerId }}
                    >
                      {invoice.customerByCustomerId?.company}
                    </Link>
                    <p className="mt-2">
                      {invoice.customerByCustomerId?.contact}　
                      {invoice.customerByCustomerId?.email}
                    </p>
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 mb-2">請求金額</dt>
                  <dd className="text-2xl font-bold">
                    {invoice.amount.toLocaleString("ja-JP")}円
                  </dd>
                </div>
              </dl>
              {approvalInfo?.approvedAt ? (
                <Banner
                  role="status"
                  status="success"
                  title={confirmed ? "請求書を承認しました" : "承認情報"}
                  description={
                    <span className="flex flex-wrap gap-x-6 gap-y-1">
                      <span className="break-all">
                        承認者　{approvalInfo.approvedBy}
                      </span>
                      <span>
                        承認日時
                        <time
                          className="ml-3"
                          dateTime={approvalInfo.approvedAt}
                        >
                          {new Date(approvalInfo.approvedAt).toLocaleString(
                            "ja-JP",
                          )}
                        </time>
                      </span>
                    </span>
                  }
                />
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  {invoice.viewerCanDelete && (
                    <div className="mr-auto">
                      <Button
                        label="削除"
                        variant="destructive"
                        isDisabled={busy}
                        onClick={() => setDeleting(true)}
                      />
                    </div>
                  )}
                  {invoice.viewerCanUpdate && (
                    <Button
                      label="編集"
                      variant="secondary"
                      isDisabled={busy}
                      onClick={() => setEditing(true)}
                    />
                  )}
                  {invoice.viewerCanApprove ? (
                    <Button
                      label="承認する"
                      variant="primary"
                      isDisabled={busy}
                      onClick={() =>
                        setReview({
                          rowId: invoice.rowId,
                          customerId: invoice.customerId,
                          amount: invoice.amount,
                          title: invoice.title,
                          issuedOn: invoice.issuedOn,
                          company: invoice.customerByCustomerId?.company ?? "",
                        })
                      }
                    />
                  ) : (
                    <p>承認権限がありません</p>
                  )}
                </div>
              )}
              {invoice.viewerCanApprove && review && (
                <AlertDialog
                  isOpen
                  onOpenChange={(open) => {
                    if (!open) setReview(null);
                  }}
                  title="請求書を承認しますか？"
                  description={
                    review.company +
                    " ／ " +
                    review.title +
                    " ／ " +
                    review.amount.toLocaleString("ja-JP") +
                    "円。承認後は編集・削除できません。"
                  }
                  cancelLabel="キャンセル"
                  actionLabel="承認を確定"
                  actionVariant="primary"
                  onAction={approve}
                />
              )}
              {invoice.viewerCanDelete && (
                <AlertDialog
                  isOpen={deleting}
                  onOpenChange={setDeleting}
                  title="請求書を削除しますか？"
                  description={
                    invoice.title + " を削除します。この操作は取り消せません。"
                  }
                  cancelLabel="キャンセル"
                  actionLabel="削除する"
                  actionVariant="destructive"
                  onAction={remove}
                />
              )}
              {invoice.viewerCanUpdate && editing && (
                <InvoiceEditor
                  invoice={invoice}
                  close={() => setEditing(false)}
                />
              )}
              {change.error && <p role="alert">削除できませんでした。</p>}
              {approval.error && approval.variables.rowId === invoice.rowId && (
                <div className="mt-4">
                  <Banner
                    role="alert"
                    status="error"
                    title="承認できませんでした"
                    description="最新の請求内容と承認権限を確認してください。"
                  />
                </div>
              )}
            </>
          ) : isPending ? (
            "読み込み中…"
          ) : error ? (
            "請求書を取得できませんでした"
          ) : (
            "請求書が見つかりません"
          )}
        </div>
      </Card>
    </div>
  );
}
