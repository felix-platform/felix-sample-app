import { mkdir, writeFile, rename } from "node:fs/promises";
import { createTransport } from "nodemailer";
import { createPdf } from "./createPdf.ts";
import type { Invoice } from "./loadInvoice.ts";

export async function writeDraft(invoice: Invoice) {
  const drafts = createTransport({
    streamTransport: true,
    buffer: true,
    newline: "windows",
  });
  const dir = new URL(
    "../../../../output/" + invoice.id + "/",
    import.meta.url,
  );
  const pdf = await createPdf(invoice);
  const { message } = await drafts.sendMail({
    headers: { "X-Unsent": "1" },
    to: { name: invoice.contact, address: invoice.email },
    subject: "請求書のご送付　" + invoice.title,
    text: [
      invoice.company,
      invoice.contact + " 様",
      "",
      "いつもお世話になっております。",
      invoice.title + " の請求書を添付いたします。",
      "ご確認のほどよろしくお願いいたします。",
    ].join("\n"),
    attachments: [
      { filename: "invoice.pdf", content: pdf, contentType: "application/pdf" },
    ],
  });
  await mkdir(dir, { recursive: true, mode: 0o700 });
  for (const [name, data] of [
    ["invoice.pdf", pdf],
    ["draft.eml", message],
  ] as const) {
    const tmp = new URL(name + ".tmp", dir);
    await writeFile(tmp, data, { mode: 0o600 });
    await rename(tmp, new URL(name, dir));
  }
}
