/* eslint-disable */
import * as types from './graphql';
import type { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';

/**
 * Map of all GraphQL operations in the project.
 *
 * This map has several performance disadvantages:
 * 1. It is not tree-shakeable, so it will include all operations in the project.
 * 2. It is not minifiable, so the string of a GraphQL query will be multiple times inside the bundle.
 * 3. It does not support dead code elimination, so it will add unused operations.
 *
 * Therefore it is highly recommended to use the babel or swc plugin for production.
 * Learn more about it here: https://the-guild.dev/graphql/codegen/plugins/presets/preset-client#reducing-bundle-size
 */
type Documents = {
    "fragment CustomerEditorFields on Customer {\n  rowId\n  company\n  contact\n  email\n}\n\nmutation CreateCustomer($input: CreateCustomerInput!) {\n  createCustomer(input: $input) {\n    customer {\n      rowId\n    }\n  }\n}\n\nmutation UpdateCustomer($input: UpdateCustomerByRowIdInput!) {\n  updateCustomerByRowId(input: $input) {\n    customer {\n      rowId\n    }\n  }\n}\n\nmutation DeleteCustomer($input: DeleteCustomerByRowIdInput!) {\n  deleteCustomerByRowId(input: $input) {\n    customer {\n      rowId\n    }\n  }\n}": typeof types.CustomerEditorFieldsFragmentDoc,
    "query CustomerDetail($rowId: UUID!) {\n  customerByRowId(rowId: $rowId) {\n    company\n    contact\n    email\n    invoicesByCustomerId {\n      nodes {\n        ...InvoiceSummary\n      }\n    }\n  }\n  invoiceStats(input: {customerId: $rowId}) {\n    invoiceCount\n    approvedCount\n    totalYen\n    approvedYen\n  }\n}": typeof types.CustomerDetailDocument,
    "query Customers {\n  allCustomers {\n    nodes {\n      ...CustomerEditorFields\n    }\n  }\n  invoiceStats {\n    customerId\n    invoiceCount\n    approvedCount\n    totalYen\n  }\n}": typeof types.CustomersDocument,
    "query InvoiceCustomers {\n  allCustomers {\n    nodes {\n      rowId\n      company\n      contact\n    }\n  }\n}\n\nmutation CreateInvoice($input: CreateInvoiceInput!) {\n  createInvoice(input: $input) {\n    invoice {\n      rowId\n    }\n  }\n}\n\nmutation UpdateInvoice($input: UpdateInvoiceByRowIdInput!) {\n  updateInvoiceByRowId(input: $input) {\n    invoice {\n      rowId\n    }\n  }\n}\n\nmutation DeleteInvoice($input: DeleteInvoiceByRowIdInput!) {\n  deleteInvoiceByRowId(input: $input) {\n    invoice {\n      rowId\n    }\n  }\n}": typeof types.InvoiceCustomersDocument,
    "fragment InvoiceSummary on Invoice {\n  rowId\n  approvedAt\n  title\n  amount\n  issuedOn\n}\n\nquery CustomerInvoices($customerId: UUID!) {\n  allInvoices(condition: {customerId: $customerId}) {\n    nodes {\n      ...InvoiceSummary\n    }\n  }\n}": typeof types.InvoiceSummaryFragmentDoc,
    "mutation ApproveInvoice($input: ApproveInvoiceInput!) {\n  approveInvoice(input: $input) {\n    success\n    invoiceId\n    approvedBy\n    approvedAt\n  }\n}": typeof types.ApproveInvoiceDocument,
    "query InvoiceDetail($rowId: UUID!) {\n  invoiceByRowId(rowId: $rowId) {\n    ...InvoiceSummary\n    approvedBy\n    viewerCanUpdate\n    viewerCanDelete\n    viewerCanApprove\n    customerId\n    customerByCustomerId {\n      company\n      contact\n      email\n    }\n  }\n}": typeof types.InvoiceDetailDocument,
    "query Invoices {\n  allInvoices {\n    nodes {\n      ...InvoiceSummary\n      customerId\n      customerByCustomerId {\n        company\n      }\n    }\n  }\n}": typeof types.InvoicesDocument,
};
const documents: Documents = {
    "fragment CustomerEditorFields on Customer {\n  rowId\n  company\n  contact\n  email\n}\n\nmutation CreateCustomer($input: CreateCustomerInput!) {\n  createCustomer(input: $input) {\n    customer {\n      rowId\n    }\n  }\n}\n\nmutation UpdateCustomer($input: UpdateCustomerByRowIdInput!) {\n  updateCustomerByRowId(input: $input) {\n    customer {\n      rowId\n    }\n  }\n}\n\nmutation DeleteCustomer($input: DeleteCustomerByRowIdInput!) {\n  deleteCustomerByRowId(input: $input) {\n    customer {\n      rowId\n    }\n  }\n}": types.CustomerEditorFieldsFragmentDoc,
    "query CustomerDetail($rowId: UUID!) {\n  customerByRowId(rowId: $rowId) {\n    company\n    contact\n    email\n    invoicesByCustomerId {\n      nodes {\n        ...InvoiceSummary\n      }\n    }\n  }\n  invoiceStats(input: {customerId: $rowId}) {\n    invoiceCount\n    approvedCount\n    totalYen\n    approvedYen\n  }\n}": types.CustomerDetailDocument,
    "query Customers {\n  allCustomers {\n    nodes {\n      ...CustomerEditorFields\n    }\n  }\n  invoiceStats {\n    customerId\n    invoiceCount\n    approvedCount\n    totalYen\n  }\n}": types.CustomersDocument,
    "query InvoiceCustomers {\n  allCustomers {\n    nodes {\n      rowId\n      company\n      contact\n    }\n  }\n}\n\nmutation CreateInvoice($input: CreateInvoiceInput!) {\n  createInvoice(input: $input) {\n    invoice {\n      rowId\n    }\n  }\n}\n\nmutation UpdateInvoice($input: UpdateInvoiceByRowIdInput!) {\n  updateInvoiceByRowId(input: $input) {\n    invoice {\n      rowId\n    }\n  }\n}\n\nmutation DeleteInvoice($input: DeleteInvoiceByRowIdInput!) {\n  deleteInvoiceByRowId(input: $input) {\n    invoice {\n      rowId\n    }\n  }\n}": types.InvoiceCustomersDocument,
    "fragment InvoiceSummary on Invoice {\n  rowId\n  approvedAt\n  title\n  amount\n  issuedOn\n}\n\nquery CustomerInvoices($customerId: UUID!) {\n  allInvoices(condition: {customerId: $customerId}) {\n    nodes {\n      ...InvoiceSummary\n    }\n  }\n}": types.InvoiceSummaryFragmentDoc,
    "mutation ApproveInvoice($input: ApproveInvoiceInput!) {\n  approveInvoice(input: $input) {\n    success\n    invoiceId\n    approvedBy\n    approvedAt\n  }\n}": types.ApproveInvoiceDocument,
    "query InvoiceDetail($rowId: UUID!) {\n  invoiceByRowId(rowId: $rowId) {\n    ...InvoiceSummary\n    approvedBy\n    viewerCanUpdate\n    viewerCanDelete\n    viewerCanApprove\n    customerId\n    customerByCustomerId {\n      company\n      contact\n      email\n    }\n  }\n}": types.InvoiceDetailDocument,
    "query Invoices {\n  allInvoices {\n    nodes {\n      ...InvoiceSummary\n      customerId\n      customerByCustomerId {\n        company\n      }\n    }\n  }\n}": types.InvoicesDocument,
};

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 *
 *
 * @example
 * ```ts
 * const query = graphql(`query GetUser($id: ID!) { user(id: $id) { name } }`);
 * ```
 *
 * The query argument is unknown!
 * Please regenerate the types.
 */
export function graphql(source: string): unknown;

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "fragment CustomerEditorFields on Customer {\n  rowId\n  company\n  contact\n  email\n}\n\nmutation CreateCustomer($input: CreateCustomerInput!) {\n  createCustomer(input: $input) {\n    customer {\n      rowId\n    }\n  }\n}\n\nmutation UpdateCustomer($input: UpdateCustomerByRowIdInput!) {\n  updateCustomerByRowId(input: $input) {\n    customer {\n      rowId\n    }\n  }\n}\n\nmutation DeleteCustomer($input: DeleteCustomerByRowIdInput!) {\n  deleteCustomerByRowId(input: $input) {\n    customer {\n      rowId\n    }\n  }\n}"): (typeof documents)["fragment CustomerEditorFields on Customer {\n  rowId\n  company\n  contact\n  email\n}\n\nmutation CreateCustomer($input: CreateCustomerInput!) {\n  createCustomer(input: $input) {\n    customer {\n      rowId\n    }\n  }\n}\n\nmutation UpdateCustomer($input: UpdateCustomerByRowIdInput!) {\n  updateCustomerByRowId(input: $input) {\n    customer {\n      rowId\n    }\n  }\n}\n\nmutation DeleteCustomer($input: DeleteCustomerByRowIdInput!) {\n  deleteCustomerByRowId(input: $input) {\n    customer {\n      rowId\n    }\n  }\n}"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "query CustomerDetail($rowId: UUID!) {\n  customerByRowId(rowId: $rowId) {\n    company\n    contact\n    email\n    invoicesByCustomerId {\n      nodes {\n        ...InvoiceSummary\n      }\n    }\n  }\n  invoiceStats(input: {customerId: $rowId}) {\n    invoiceCount\n    approvedCount\n    totalYen\n    approvedYen\n  }\n}"): (typeof documents)["query CustomerDetail($rowId: UUID!) {\n  customerByRowId(rowId: $rowId) {\n    company\n    contact\n    email\n    invoicesByCustomerId {\n      nodes {\n        ...InvoiceSummary\n      }\n    }\n  }\n  invoiceStats(input: {customerId: $rowId}) {\n    invoiceCount\n    approvedCount\n    totalYen\n    approvedYen\n  }\n}"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "query Customers {\n  allCustomers {\n    nodes {\n      ...CustomerEditorFields\n    }\n  }\n  invoiceStats {\n    customerId\n    invoiceCount\n    approvedCount\n    totalYen\n  }\n}"): (typeof documents)["query Customers {\n  allCustomers {\n    nodes {\n      ...CustomerEditorFields\n    }\n  }\n  invoiceStats {\n    customerId\n    invoiceCount\n    approvedCount\n    totalYen\n  }\n}"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "query InvoiceCustomers {\n  allCustomers {\n    nodes {\n      rowId\n      company\n      contact\n    }\n  }\n}\n\nmutation CreateInvoice($input: CreateInvoiceInput!) {\n  createInvoice(input: $input) {\n    invoice {\n      rowId\n    }\n  }\n}\n\nmutation UpdateInvoice($input: UpdateInvoiceByRowIdInput!) {\n  updateInvoiceByRowId(input: $input) {\n    invoice {\n      rowId\n    }\n  }\n}\n\nmutation DeleteInvoice($input: DeleteInvoiceByRowIdInput!) {\n  deleteInvoiceByRowId(input: $input) {\n    invoice {\n      rowId\n    }\n  }\n}"): (typeof documents)["query InvoiceCustomers {\n  allCustomers {\n    nodes {\n      rowId\n      company\n      contact\n    }\n  }\n}\n\nmutation CreateInvoice($input: CreateInvoiceInput!) {\n  createInvoice(input: $input) {\n    invoice {\n      rowId\n    }\n  }\n}\n\nmutation UpdateInvoice($input: UpdateInvoiceByRowIdInput!) {\n  updateInvoiceByRowId(input: $input) {\n    invoice {\n      rowId\n    }\n  }\n}\n\nmutation DeleteInvoice($input: DeleteInvoiceByRowIdInput!) {\n  deleteInvoiceByRowId(input: $input) {\n    invoice {\n      rowId\n    }\n  }\n}"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "fragment InvoiceSummary on Invoice {\n  rowId\n  approvedAt\n  title\n  amount\n  issuedOn\n}\n\nquery CustomerInvoices($customerId: UUID!) {\n  allInvoices(condition: {customerId: $customerId}) {\n    nodes {\n      ...InvoiceSummary\n    }\n  }\n}"): (typeof documents)["fragment InvoiceSummary on Invoice {\n  rowId\n  approvedAt\n  title\n  amount\n  issuedOn\n}\n\nquery CustomerInvoices($customerId: UUID!) {\n  allInvoices(condition: {customerId: $customerId}) {\n    nodes {\n      ...InvoiceSummary\n    }\n  }\n}"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "mutation ApproveInvoice($input: ApproveInvoiceInput!) {\n  approveInvoice(input: $input) {\n    success\n    invoiceId\n    approvedBy\n    approvedAt\n  }\n}"): (typeof documents)["mutation ApproveInvoice($input: ApproveInvoiceInput!) {\n  approveInvoice(input: $input) {\n    success\n    invoiceId\n    approvedBy\n    approvedAt\n  }\n}"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "query InvoiceDetail($rowId: UUID!) {\n  invoiceByRowId(rowId: $rowId) {\n    ...InvoiceSummary\n    approvedBy\n    viewerCanUpdate\n    viewerCanDelete\n    viewerCanApprove\n    customerId\n    customerByCustomerId {\n      company\n      contact\n      email\n    }\n  }\n}"): (typeof documents)["query InvoiceDetail($rowId: UUID!) {\n  invoiceByRowId(rowId: $rowId) {\n    ...InvoiceSummary\n    approvedBy\n    viewerCanUpdate\n    viewerCanDelete\n    viewerCanApprove\n    customerId\n    customerByCustomerId {\n      company\n      contact\n      email\n    }\n  }\n}"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "query Invoices {\n  allInvoices {\n    nodes {\n      ...InvoiceSummary\n      customerId\n      customerByCustomerId {\n        company\n      }\n    }\n  }\n}"): (typeof documents)["query Invoices {\n  allInvoices {\n    nodes {\n      ...InvoiceSummary\n      customerId\n      customerByCustomerId {\n        company\n      }\n    }\n  }\n}"];

export function graphql(source: string) {
  return (documents as any)[source] ?? {};
}

export type DocumentType<TDocumentNode extends DocumentNode<any, any>> = TDocumentNode extends DocumentNode<  infer TType,  any>  ? TType  : never;