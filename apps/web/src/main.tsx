import { InternationalizationProvider } from "@astryxdesign/core/i18n";
import ja from "@astryxdesign/core/locales/ja-JP.generated.js";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { auth } from "./shared/auth";
import { Layout } from "./Layout";
import { CustomerList } from "./features/customers/list/page";
import { CustomerDetail } from "./features/customers/detail/page";
import { InvoiceList } from "./features/invoices/list/page";
import { InvoiceDetail } from "./features/invoices/detail/page";
import { Theme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral/built";
import "./vendors.css";

// Consume code/state and restore the requested page before the router reads the URL.
const loginFailed = await auth.handleCallback().then(
  () => false,
  () => true,
);
const client = new QueryClient();
const root = createRootRoute({
  component: () => <Layout loginFailed={loginFailed} />,
});
const list = createRoute({
  getParentRoute: () => root,
  path: "/",
  component: CustomerList,
});
const detail = createRoute({
  getParentRoute: () => root,
  path: "/customers/$id",
  component: CustomerDetail,
});
const invoices = createRoute({
  getParentRoute: () => root,
  path: "/invoices",
  component: InvoiceList,
});
const invoice = createRoute({
  getParentRoute: () => root,
  path: "/invoices/$id",
  component: InvoiceDetail,
});
const router = createRouter({
  routeTree: root.addChildren([list, detail, invoices, invoice]),
});
declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={client}>
    <InternationalizationProvider locale="ja-JP" messages={{ "ja-JP": ja }}>
      <Theme theme={neutralTheme} mode="light">
        <RouterProvider router={router} />
      </Theme>
    </InternationalizationProvider>
  </QueryClientProvider>,
);
