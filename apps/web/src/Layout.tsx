import { useState } from "react";
import { auth } from "./shared/auth";
import { useQuery } from "@tanstack/react-query";
import { Outlet, useLocation } from "@tanstack/react-router";
import { Owner } from "./shared/owner";
import { Button, Link, Badge } from "./shared/ui";

type User = { id: string; name: string; role: string };
const registrationMessage =
  "CRM の利用登録が必要です。管理者に連絡してください。";

export function Layout({ loginFailed }: { loginFailed: boolean }) {
  const [failed, setFailed] = useState(loginFailed);
  const session = useQuery({
    queryKey: ["session"],
    queryFn: async (): Promise<User | null> => {
      const res = await auth.fetch("/auth/me");
      if (res.status === 401) return null;
      if (res.status === 403) {
        await auth.logout();
        throw Error(registrationMessage);
      }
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
        {session.error.message === registrationMessage
          ? registrationMessage
          : "認証状態を確認できませんでした。"}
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
          {failed && (
            <p role="alert" className="mb-4 text-sm text-red-700">
              ログインできませんでした。もう一度お試しください。
            </p>
          )}
          <Button
            label="Felix Auth でログイン"
            variant="primary"
            onClick={() => void auth.login().catch(() => setFailed(true))}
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
                await auth.logout();
                window.location.replace("/");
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
