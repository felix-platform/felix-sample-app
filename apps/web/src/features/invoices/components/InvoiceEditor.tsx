import { useContext, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { DateInput } from "@astryxdesign/core/DateInput";
import { NumberInput } from "@astryxdesign/core/NumberInput";
import {
  Button,
  Dialog,
  DialogHeader,
  Selector,
  TextInput,
} from "../../../shared/ui";
import type { InvoiceDetailQuery } from "../../../generated/graphql";
import { Owner } from "../../../shared/owner";
import { useInvoiceCustomers, useInvoiceChange } from "./hooks";

function today() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
export function InvoiceEditor({
  invoice,
  customerId,
  close,
}: {
  invoice?: InvoiceDetailQuery["invoiceByRowId"];
  customerId?: string;
  close: () => void;
}) {
  const owner = useContext(Owner);
  const customers = useInvoiceCustomers(owner);
  const change = useInvoiceChange(owner);
  const navigate = useNavigate();
  const [customer, setCustomer] = useState(invoice?.customerId ?? customerId);
  const [title, setTitle] = useState(invoice?.title ?? "");
  const [amount, setAmount] = useState<number | null>(invoice?.amount ?? null);
  const [date, setDate] = useState<
    React.ComponentProps<typeof DateInput>["value"]
  >(
    (invoice?.issuedOn ?? today()) as React.ComponentProps<
      typeof DateInput
    >["value"],
  );
  const [badDate, setBadDate] = useState(false);
  const [badAmount, setBadAmount] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const valid =
    customers.data?.some((c) => c.rowId === customer) &&
    title.trim() &&
    date &&
    !badDate &&
    !badAmount &&
    amount &&
    Number.isInteger(amount) &&
    amount > 0 &&
    amount <= 2147483647;
  function submit() {
    setAttempted(true);
    if (!valid || !customer || !date || !amount) return;
    const input = {
      customerId: customer,
      title: title.trim(),
      amount,
      issuedOn: date,
    };
    change.mutate(
      invoice
        ? { action: "update", id: invoice.id, invoice: input }
        : { action: "create", invoice: input },
      {
        onSuccess: (id) => {
          close();
          if (id) navigate({ to: "/invoices/$id", params: { id } });
        },
      },
    );
  }
  return (
    <Dialog
      isOpen
      width={460}
      onOpenChange={(open) => {
        if (!open && !change.isPending) close();
      }}
    >
      <DialogHeader title={invoice ? "請求書を編集" : "請求書を登録"} />
      <div className="grid gap-4 p-5">
        {customers.data?.length ? (
          <Selector
            label="請求先"
            placeholder="顧客を選択"
            options={customers.data.map((c) => ({
              value: c.rowId,
              label: c.company + "（" + c.contact + "）",
            }))}
            value={customer}
            onChange={setCustomer}
          />
        ) : (
          <p>
            {customers.isPending
              ? "読み込み中…"
              : customers.error
                ? "顧客を取得できませんでした"
                : "先に顧客を登録してください。"}
          </p>
        )}
        <TextInput label="件名" value={title} onChange={setTitle} />
        <NumberInput
          label="請求金額（円）"
          value={amount}
          hasClear
          onChange={setAmount}
          onEntryErrorChange={(e) => setBadAmount(!!e)}
        />
        <DateInput
          label="発行日"
          value={date}
          onChange={setDate}
          onEntryErrorChange={(e) => setBadDate(!!e)}
        />
        {attempted && !valid && (
          <p role="alert">
            請求先、件名、発行日と1〜2,147,483,647円の整数金額を指定してください。
          </p>
        )}
        {change.error && (
          <p role="alert">
            保存できませんでした。請求書の状態を確認してください。
          </p>
        )}
        <div className="flex justify-end gap-3">
          <Button
            label="キャンセル"
            variant="secondary"
            isDisabled={change.isPending}
            onClick={close}
          />
          <Button
            label="保存"
            variant="primary"
            isDisabled={change.isPending}
            onClick={submit}
          />
        </div>
      </div>
    </Dialog>
  );
}
