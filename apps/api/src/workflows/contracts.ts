export type Owner = string;
export function isOwner(value: unknown): value is Owner {
  return typeof value === "string" && value.length > 0;
}
export const invoiceReport = {
  queueName: "crm-reports",
  workflowName: "invoiceReport",
} as const;
export type Report = {
  invoiceCount: number;
  totalYen: string;
  approvedCount: number;
};
export type InvoiceReport = (owner: Owner) => Promise<Report>;

export const prepareInvoice = {
  queueName: "crm-invoices",
  workflowName: "prepareInvoice",
} as const;
export type PrepareInvoice = (id: string, owner: Owner) => Promise<void>;
