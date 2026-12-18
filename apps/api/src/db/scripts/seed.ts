import config from "../../../felix.config.ts";
import { resolve } from "node:path";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { customers } from "../tables/customers.ts";
import { invoices } from "../tables/invoices.ts";

const { users, roles, profile } = await config.authTables(
  resolve(import.meta.dirname, "../../.."),
);
const db = drizzle(config.dbCredentials.url);
try {
  await db.transaction(async (tx) => {
    await tx.execute(sql`lock table ${customers} in share row exclusive mode`);
    if (await tx.$count(customers)) {
      console.log("顧客が登録済みのためデモデータの追加をスキップしました。");
      return;
    }
    const [member] = await tx
      .select({ id: roles.id })
      .from(roles.table)
      .where(eq(roles.code, "MEMBER"));
    if (!member) throw Error("MEMBER role is required");
    await tx
      .insert(users.table)
      .values(
        ["sato", "ito"].map((id) => ({
          id,
          [profile.identity.iss]: "urn:crm:unbound",
          [profile.identity.sub]: id,
          name: id,
          [profile.role.via]: member.id,
          [profile.active]: false,
        })),
      )
      .onConflictDoNothing({ target: users.id });
    const rows = await tx
      .insert(customers)
      .values([
        {
          company: "青葉商事",
          contact: "田中 一郎",
          email: "tanaka@example.com",
          owner: "sato",
        },
        {
          company: "みなと物流",
          contact: "小林 美咲",
          email: "kobayashi@example.com",
          owner: "sato",
        },
        {
          company: "北山製作所",
          contact: "中村 健",
          email: "nakamura@example.com",
          owner: "sato",
        },
        {
          company: "東雲デザイン",
          contact: "山口 葵",
          email: "yamaguchi@example.com",
          owner: "ito",
        },
      ])
      .returning({ id: customers.id, email: customers.email });
    const ids = Object.fromEntries(rows.map(({ email, id }) => [email, id]));
    await tx.insert(invoices).values([
      {
        customerId: ids["tanaka@example.com"],
        title: "初期設定費",
        amount: 88000,
        issuedOn: "2026-11-01",
      },
      {
        customerId: ids["tanaka@example.com"],
        title: "12月利用料",
        amount: 22000,
        issuedOn: "2026-12-01",
      },
      {
        customerId: ids["yamaguchi@example.com"],
        title: "保守費",
        amount: 33000,
        issuedOn: "2026-12-01",
      },
    ]);
  });
} finally {
  await db.$client.end();
}
