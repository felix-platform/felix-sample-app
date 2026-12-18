import PDFDocument from "pdfkit";
import { fileURLToPath } from "node:url";
import { buffer } from "node:stream/consumers";
import type { Invoice } from "./loadInvoice.ts";

const font = fileURLToPath(
  import.meta
    .resolve("@fontsource/noto-sans-jp/files/noto-sans-jp-japanese-400-normal.woff"),
);

export function createPdf(invoice: Invoice) {
  const doc = new PDFDocument({
    size: "A4",
    margin: 54,
    info: { Title: "請求書 " + invoice.id },
  });
  doc.font(font).fillColor("#174658").fontSize(28).text("請求書");
  doc
    .fontSize(11)
    .text("発行日　" + invoice.issuedOn, { align: "right" })
    .text("請求書番号　" + invoice.id, { align: "right" });
  doc
    .moveDown(2)
    .fillColor("#172434")
    .fontSize(16)
    .text(invoice.company)
    .text(invoice.contact + " 様");
  doc.moveDown(2).fontSize(12).text("下記のとおりご請求申し上げます。");
  doc
    .moveDown()
    .fontSize(22)
    .fillColor("#174658")
    .text("ご請求金額　" + invoice.amount.toLocaleString("ja-JP") + " 円");
  doc
    .moveDown()
    .fontSize(13)
    .fillColor("#172434")
    .text("件名　" + invoice.title);
  doc.end();
  return buffer(doc);
}
