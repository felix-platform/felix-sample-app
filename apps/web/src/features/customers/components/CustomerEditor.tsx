import {
  Button,
  Dialog,
  DialogHeader,
  TextInput,
  AlertDialog,
} from "../../../shared/ui";
import { useContext, useState } from "react";
import { useSave } from "./useSave";
import type { CustomerEditorFieldsFragment } from "../../../generated/graphql";
import { Owner } from "../../../shared/owner";
export function CustomerEditor({
  row,
  hasInvoices,
  close,
  done,
}: {
  row: CustomerEditorFieldsFragment | null;
  hasInvoices: boolean;
  close: () => void;
  done: () => void;
}) {
  const save = useSave(useContext(Owner), done);
  const [deleting, setDeleting] = useState(false);
  const [company, setCompany] = useState(row?.company ?? "");
  const [contact, setContact] = useState(row?.contact ?? "");
  const [email, setEmail] = useState(row?.email ?? "");
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const customer = {
      company: company.trim(),
      contact: contact.trim(),
      email: email.trim(),
    };
    save.mutate(
      row
        ? {
            action: "updateCustomer",
            input: { id: row.id, customerPatch: customer },
          }
        : { action: "createCustomer", input: { customer } },
    );
  }

  return (
    <Dialog
      isOpen
      width={450}
      onOpenChange={(open) => {
        if (!open && !save.isPending) close();
      }}
    >
      <DialogHeader title={row ? "顧客を編集" : "顧客を追加"} />
      <form className="grid gap-4 p-5" onSubmit={submit}>
        <TextInput label="会社名" value={company} onChange={setCompany} />
        <TextInput label="担当者名" value={contact} onChange={setContact} />
        <TextInput
          label="メールアドレス"
          type="email"
          value={email}
          onChange={setEmail}
        />
        {hasInvoices && (
          <p className="text-sm text-slate-600">
            請求書がある顧客は削除できません。
          </p>
        )}
        {save.error && <p role="alert">保存できませんでした。</p>}
        <div className="flex gap-2 justify-end">
          {row && (
            <div className="mr-auto">
              <Button
                label="削除"
                variant="destructive"
                isDisabled={save.isPending || hasInvoices}
                onClick={() => setDeleting(true)}
              />
            </div>
          )}
          <Button
            label="キャンセル"
            variant="secondary"
            isDisabled={save.isPending}
            onClick={close}
          />
          <Button
            label="保存"
            variant="primary"
            type="submit"
            isDisabled={
              save.isPending ||
              !company.trim() ||
              !contact.trim() ||
              !email.trim()
            }
          />
        </div>
      </form>
      {row && (
        <AlertDialog
          isOpen={deleting}
          onOpenChange={setDeleting}
          title="顧客を削除しますか？"
          description={
            row.company + " を削除します。この操作は取り消せません。"
          }
          cancelLabel="キャンセル"
          actionLabel="削除する"
          actionVariant="destructive"
          onAction={() =>
            save.mutate({ action: "deleteCustomer", input: { id: row.id } })
          }
        />
      )}
    </Dialog>
  );
}
