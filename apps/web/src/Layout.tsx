import { useQuery } from "@tanstack/react-query";
import { Outlet, useLocation } from "@tanstack/react-router";
import { Owner } from "./shared/owner";
import { Button, Link, Badge } from "./shared/ui";

type User = { id: string; name: string; role: string };
export function Layout() {
  const session = useQuery({
    queryKey: ["session"],
    queryFn: async (): Promise<User | null> => {
      const res = await fetch("/auth/me", { cache: "no-store" });
      if (!res.ok) throw Error("認証状態を取得できませんでした");
      return res.json();
    },
    retry: false,
  });
  const invoices = useLocation({
    select: (l) => l.pathname.startsWith("/invoices"),
  });

  if (session.isPending)
    return <main className="p-10">ログイン状態を確認中…</main>;
  if (session.isError)
    return (
      <main className="p-10">
        認証状態を確認できませんでした。
        <Button label="再試行" onClick={() => void session.refetch()} />
      </main>
    );
  const user = session.data;
  if (!user)
    return (
      <main className="grid min-h-screen place-items-center bg-slate-50 px-5">
        <section className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="text-sm font-semibold text-slate-500">Felix</div>
          <h1 className="mt-2 mb-7 text-2xl font-bold">顧客・請求書管理</h1>
          <Button
            label="Felix Auth でログイン"
            variant="primary"
            onClick={() => window.location.assign("/auth/login")}
          />
        </section>
      </main>
    );
  const owner = user.id;
  return (
    <>
      <header className="bg-white border-b border-slate-200">
        <div className="mx-auto max-w-6xl flex items-center flex-wrap gap-5 px-5 py-4">
          <div className="flex items-center gap-2 text-xl font-bold">
            Felix{" "}
            <Badge
              label={
                user.role === "ADMIN"
                  ? "管理者"
                  : user.role === "MEMBER"
                    ? "メンバー"
                    : user.role
              }
            />
          </div>
          <nav className="flex items-center gap-5 max-sm:order-last max-sm:w-full">
            <Link to="/" hasUnderline={!invoices}>
              顧客
            </Link>
            <Link to="/invoices" hasUnderline={invoices}>
              請求書
            </Link>
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <span className="text-sm">{user.name}</span>
            <Button
              label="ログアウト"
              onClick={async () => {
                const res = await fetch("/auth/logout", { method: "POST" });
                if (res.ok) window.location.replace("/");
              }}
            />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-10">
        <Owner.Provider key={owner} value={owner}>
          <Outlet />
        </Owner.Provider>
      </main>
    </>
  );
}
