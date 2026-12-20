# 開発手順 ｜ 請求書に「備考」を追加する

**完成条件**　未承認の請求書で備考を登録・変更・クリアでき、詳細を開き直しても値が残る。顧客一覧には出さない。担当者のアクセス範囲と承認後の編集禁止は維持する。

これは現行コードを使った練習例。備考は確認対象外のメモとする。承認の判断材料にする場合は末尾の手順も参照。[初回セットアップ](../README.md#ローカルで試す) を済ませ、作業用ブランチと専用の開発DBで進める。コマンドはリポジトリ直下で実行する。

[実装ファイルの早見表・RLSの仕組み](development.md) ｜ [画面・テーブル・業務操作の追加](#応用)

### 作業を始める前に

開発用 DB で[デモ顧客の割り当て](development.md#デモ顧客の割り当て)に従い、`npx felix user create` で佐藤を `ADMIN`、伊藤を `MEMBER` として事前登録する。CRM への登録はオフラインで行える。[Felix Auth の設定](../README.md#felix-auth-の接続設定)を済ませ、登録したメールを確認済みの各アカウントでログインする。

- 新規DBは `npm run migrate` で[初期SQL](../apps/api/src/db/migrations/0000_init.sql)を適用し、`npm run seed` で初期ロールとデモデータを登録する。顧客が登録済みならデモ投入はスキップされる。
- 既存DBは[旧版からの移行](../README.md#旧版からの移行)で適用済みの履歴を確認する。旧 `0003` まで適用済みなら、そのまま `npm run migrate` を実行できる。
- この例で編集するのはテーブル定義・新しい移行SQL・詳細Query・フォーム・詳細画面。適用済みの移行 SQL は変更しない。

## 1　DBに何を保存するか決める

[apps/api/src/db/schema/invoices.ts](../apps/api/src/db/schema/invoices.ts) の `title` の次に1行追加する。

```diff
 title: text().notNull(),
+memo: text(),
 amount: integer().notNull(),
```

`notNull()` を付けないので既存の請求書でも空欄にできる。この時点では TypeScript の定義だけが変わる。

## 2　移行SQLを生成して、書き込み権限を付ける

```sh
npm run generate
git status --short
```

`apps/api/src/db/migrations/` に増えた **新しい SQL ファイル** を開く。最初の行が自動生成されるので、その下に区切りと `GRANT` を追記する。

```sql
ALTER TABLE "crm"."invoices" ADD COLUMN "memo" text;
--> statement-breakpoint
GRANT INSERT (memo), UPDATE (memo) ON crm.invoices TO app_user;
```

[初期SQL](../apps/api/src/db/migrations/0000_init.sql) で請求書の登録・更新は列ごとに許可している。新しい列にも許可が必要になる。参照はテーブル単位で許可済み。行の範囲は既存の RLS が引き続き制限する。

## 3　実DBに反映してAPIを更新する

API が起動中ならそのターミナルで Ctrl+C を押し、ターミナルAで実行する。

```sh
npm run migrate
npm run dev
```

PostGraphile が起動時にDBを読み、`Invoice.memo` と登録・更新用の入力項目を公開する。通常の CRUD 用に Resolver を追加する作業はない。[公開 ID の設定](../README.md#felix-auth-の接続設定)後、`npm run dev` で [Hono と PostGraphile](https://github.com/felix-platform/felix/blob/3fca7bc231672d9f8881182e00190eb2ebc3fa77/packages/engine/httpServer.ts) の API と Vite を起動する。

## 4　詳細画面が備考を要求するようにする

[apps/web/src/features/invoices/detail/query.graphql](../apps/web/src/features/invoices/detail/query.graphql) の `invoiceByRowId` 内を編集する。

```diff
 ...InvoiceSummary
 approvedBy
 viewerCanUpdate
 viewerCanDelete
 viewerCanApprove
 customerId
+memo
 customerByCustomerId {
```

備考は詳細とそこから開く編集フォームで使うので共有 Fragment は変更しない。[登録・更新の Mutation](../apps/web/src/features/invoices/components/InvoiceEditor.graphql) は入力オブジェクト全体を変数で受け取るため、既存の定義をそのまま使える。

ターミナルBで実行する。[Codegen](../apps/web/codegen.ts) は移行済みの DB から出力したスキーマを参照する。

```sh
npm run codegen
git diff -- apps/web/src/generated/
```

`InvoiceDetailQuery` に `memo` が含まれることを確認する。`Cannot query field` が出たら、ターミナルAが移行先と同じDBを見ているか、移行後に再起動したかを確認する。

## 5　フォームから保存する

[InvoiceEditor.tsx](../apps/web/src/features/invoices/components/InvoiceEditor.tsx) の3か所に追記する。

```diff
 const [title, setTitle] = useState(invoice?.title ?? "");
+const [memo, setMemo] = useState(invoice?.memo ?? "");
```

```diff
 const input = {
   customerId: customer,
   title: title.trim(),
+  memo: memo.trim() || null,
```

```diff
 <TextInput label="件名" value={title} onChange={setTitle} />
+<TextInput label="備考" value={memo} onChange={setMemo} />
```

空欄は `null` を送って既存値を消す。[useInvoiceChange](../apps/web/src/features/invoices/components/hooks.ts) が新規では `invoice`、更新では `updateInvoiceByRowId` に `rowId` と `invoicePatch` を渡す。削除も `deleteInvoiceByRowId` に同じ UUID を渡す。保存成功後の顧客・請求書キャッシュの無効化も既存処理が担う。

## 6　詳細画面に表示する

[detail/page.tsx](../apps/web/src/features/invoices/detail/page.tsx) で `invoice` が取得できた場合の表示部分に追加する。

```tsx
<p className="text-sm text-slate-600">備考　{invoice.memo ?? "備考なし"}</p>
```

ターミナルAで Vite が表示した URL を開く。4080 番は API 専用。

## 7　受け入れ確認とコミット

- 佐藤で新規登録し、備考に「月末締め」と入力。詳細を再読み込みして表示を確認する。
- 「翌月払い」に変更して再読み込みし、その後に空欄で保存して「備考なし」を確認する。
- 別ブラウザで伊藤としてログインし、同じ詳細 URL を開き、佐藤のデータが出ないことを確認する。

- 自分の担当分で次の表示を確認する。承認は取り消せないので、練習用に作った請求書を使う。

| 状態 | 編集 | 削除 | 承認 |
|---|---|---|---|
| 佐藤・未承認 | 表示 | 表示 | 表示 |
| 伊藤・未承認 | 表示 | 表示 | 非表示 |
| 承認済み | 非表示 | 非表示 | 非表示 |

整形にはルートで `npm run format` を使う。コミット前に別ターミナルで全ワークスペースの整形チェック、lint、型チェックを含むビルド、差分確認を行う。

```sh
npm run format:check
npm run lint
npm run build
git status --short
git diff --check
```

コミットには定義、移行 SQL、`apps/api/src/db/migrations/meta/`、画面、GraphQL 操作、`apps/web/src/generated/`を含める。

## 応用

### 新しい画面を追加する

1. `apps/web/src/features/<機能>/<画面>/query.graphql` に画面固有の名前で Query を書く。顧客と請求書を一緒に表示するなら [顧客詳細の Query](../apps/web/src/features/customers/detail/query.graphql) を参考にする。
2. DB 移行後に `npm run codegen`。[hooks.ts](../apps/web/src/features/invoices/detail/hooks.ts) と同様に、生成された Document、変数、結果を整形する関数を [useCrmQuery](../apps/web/src/shared/queries.ts) に渡す。担当者 ID は React Context から、操作名は Document から取得する。

   ```ts
   return useCrmQuery(
     InvoiceDetailDocument,
     { rowId },
     ({ invoiceByRowId }) => invoiceByRowId,
   );
   ```

   変数なしなら `{}` を渡す。同じ操作名・担当者・変数では整形後の結果が共有されるため、画面ごとの表示差分は取得後に処理する。更新用 Hook の先頭で `const invalidate = useInvalidateCrmQueries()` とし、保存成功時は `onSuccess: invalidate` を指定する。承認は競合時も再取得するため `onSettled` で `invalidate()` を呼ぶ。
3. `page.tsx` に表示・読込中・空・失敗時の状態を書く。複数画面で共有する部品は機能内の `components/` に置く。
4. [main.tsx](../apps/web/src/main.tsx) で `createRoute` と `root.addChildren` の両方に登録し、必要なら [Layout.tsx](../apps/web/src/Layout.tsx) にリンクを追加する。
5. Vite の URL で新しい画面を直接開き、再読み込みする。画面のルート登録はフロント側で完結する。

### 新しいテーブルを追加する

1. [invoices.ts](../apps/api/src/db/schema/invoices.ts) を参考に [apps/api/src/db/schema/](../apps/api/src/db/schema/) にファイルを作る。`import { db } from "../../../felix.config.ts";` で共通の名前空間を読み込み、`db.table(...)` で主キー、列、制約、外部キーを定義する。
2. 顧客に紐づく例では `customerId: uuid("customer_id").notNull().references(() => customers.id)` と書く。移行・再起動後、両テーブルを公開すると子から顧客を取得できる。顧客から子一覧も取得する場合は外部キー列にインデックスを設定する。実際の名前は起動中の API の GraphQL スキーマで確認する。
3. [顧客の例](../apps/api/src/db/schema/customers.ts) に沿って、手順1のテーブルと同じファイルに `const permissions = definePermissions(...)` を書く。SDK がポリシーを付けた Drizzle テーブルから名前を取得するので、`table` は省略できる。`rules` では `customers.owner` のように対象テーブルの列を直接使う。Drizzle テーブルの追加設定に `...permissions.policies()` を渡す。SDK が権限定義を自動検出するため、テーブルだけを export すればよい。`npm run generate` 後、SQL に RLS の有効化とポリシーが揃っているか確認する。同じ移行ロールが `crm` に作成する通常のテーブルには CRUD が自動付与されるため、個別の `GRANT` は不要。列制限が必要な場合はテーブル単位の権限を取り消してから許可列を指定する。外部キーだけでは担当者制限は付かない。
4. 自動 CRUD が必要なら [felix.config.ts](../apps/api/felix.config.ts) の `graphql.expose` に物理テーブル名を追加する。例えば見積書なら `expose: ["customers", "invoices", "quotes"]` とする。内部専用テーブルは含めない。公開設定で DB の権限や RLS は変わらない。
5. `npm run migrate` 後に API を再起動し、`npm run codegen` でスキーマと型を更新する。`apps/web/schema.graphql` の Query、Mutation、関連フィールドを確認して画面を更新する。別担当者の親IDを指定した登録や付け替えも拒否されることをテストする。

### 請求書の操作権限を変更する

1. [invoices.ts](../apps/api/src/db/schema/invoices.ts) の `rules` を編集する。別のテーブルを参照するときは、`from ${customers} where ${customers.id} = ${invoices.customerId}` のように Drizzle のテーブルと列を `sql` に渡す。たとえば承認者を変える場合は、`viewerCanApprove` と更新後の検査に共通の `update.actions.Approve.allow` を変更する。
2. `npm run generate` で [definePermissions の設定](../apps/api/src/db/schema/invoices.ts) から生成されたポリシーの差分を確認する。手順3に沿って移行し、API を再起動する。
3. [viewerPermissionsPlugin.ts](https://github.com/felix-platform/felix/blob/3fca7bc231672d9f8881182e00190eb2ebc3fa77/packages/engine/viewerPermissionsPlugin.ts) は同じ条件を請求書の取得SQLに組み込む。[詳細画面](../apps/web/src/features/invoices/detail/page.tsx) は `viewerCanUpdate`、`viewerCanDelete`、`viewerCanApprove` でボタンとダイアログを制御する。既存条件だけの変更なら画面の修正や型の再生成は不要。
4. 画面を再読み込みして表示を確認する。権限のない担当者で承認 Mutation を直接呼び出し、`success` が `false`、ほかの3項目が `null` で、請求書が未承認のままか確認する。

### 新しい viewerCan フィールドを追加する

1. [請求書の例](../apps/api/src/db/schema/invoices.ts) に沿って `update.actions` に英大文字で始まる操作名を追加する。`Approve` なら `viewerCanApprove` が生成される。`allow` はログインユーザーの条件、`withCheck` は更新後の行の条件とする。
2. 追加した操作は RLS でも更新を許可するため、表示だけの目的では使わない。`npm run generate` で SQL を確認し、`npm run migrate` の後に API を再起動する。
3. 対象画面の Query にフィールドを追加し、`npm run codegen` を実行する。権限のない利用者の更新が DB で拒否されることも確認する。

### 集計用の Query を追加する

顧客別の請求書集計に項目を追加する場合は、[invoiceStats.ts](../apps/api/src/resolvers/invoiceStats.ts) の `returns` に項目と型を追加する。DB で必要な値を `select` に追加し、顧客と承認状態ごとの結果を `byCustomer` で顧客ごとにまとめる。たとえば未承認金額は請求総額から承認済み金額を引けば求められるため、追加の JOIN は不要。

1. [invoiceStats.ts](../apps/api/src/resolvers/invoiceStats.ts) のように、`apps/api/src/resolvers/` に [defineQuery](https://github.com/felix-platform/felix/blob/3fca7bc231672d9f8881182e00190eb2ebc3fa77/packages/sdk/query.ts) で入力・出力・集計処理を書く。`ctx.db` はログインユーザーの RLS が適用される読み取り専用の Drizzle。ファイルの default export と名前が `Plugin` で終わる export が自動登録される。
2. [一覧](../apps/web/src/features/customers/list/query.graphql) では引数なしの `invoiceStats` で担当顧客分をまとめて取得する。[詳細](../apps/web/src/features/customers/detail/query.graphql) では `invoiceStats(input: { customerId: $rowId })` で表示中の顧客に絞り、返された配列の先頭を使う。追加したい項目を画面ごとに選ぶ。
3. `npm run codegen` を実行し、[生成ファイル](../apps/web/src/generated/graphql.ts) の `CustomersDocument` と `CustomerDetailDocument` を確認する。API を再起動する。
4. [一覧の Hook](../apps/web/src/features/customers/list/hooks.ts) から [InvoiceCell](../apps/web/src/features/customers/list/InvoiceCell.tsx) に、[詳細の Hook](../apps/web/src/features/customers/detail/hooks.ts) から [InvoiceStats](../apps/web/src/features/customers/detail/InvoiceStats.tsx) に集計結果を渡す。
5. 請求書がない顧客は 0件・0円、承認時は総額を保ったまま内訳だけが変わることを確認する。別担当者の顧客は一覧に出ず、ID を直接指定しても `customerByRowId` は `null`、`invoiceStats` は空配列になる。

### 承認のような業務操作を追加する

`defineMutation` の `input` と `returns` に [請求書の列](../apps/api/src/db/schema/invoices.ts) を直接指定する。たとえば、[承認処理](../apps/api/src/resolvers/approveInvoice.ts) では以下のように型を定義する。

```typescript
import { nullable } from "@felix/sdk";
import { invoices } from "../db/schema/invoices.ts";

const input = {
  rowId: invoices.id,
  customerId: invoices.customerId,
  amount: invoices.amount,
  title: invoices.title,
  issuedOn: invoices.issuedOn,
} as const;
const returns = {
  success: "Boolean!",
  invoiceId: nullable(invoices.id),
  approvedBy: invoices.approvedBy,
  approvedAt: invoices.approvedAt,
} as const;
```

`rowId` は必須の `UUID!` とし、失敗時に `null` を返す `invoiceId` には `nullable(invoices.id)` を指定する。`approvedAt` は `String` になるので、日時は `toISOString()` で返す。`returns` から `ApproveInvoiceResult!` が生成される。`resolve` と `onForbidden` の戻り値を同じ形にそろえる。

一括更新では `returns: [{ rowId: "UUID!" }]` のように配列も指定できる。[SDK の実装例](https://github.com/felix-platform/felix/blob/3fca7bc231672d9f8881182e00190eb2ebc3fa77/README.md#業務用の-mutation-を追加する)を参照する。

1. [approveInvoice.ts](../apps/api/src/resolvers/approveInvoice.ts) を参考に `apps/api/src/resolvers/` に入力型、Mutation、更新条件を書く。確認した値が変わっていたら更新しない。今回の備考も承認対象にする場合は確認画面、送信値、入力型、NULL を考慮した更新条件のすべてに含める。
2. [defineMutation](https://github.com/felix-platform/felix/blob/3fca7bc231672d9f8881182e00190eb2ebc3fa77/packages/sdk/mutation.ts) の `resolve(input, ctx)` で、`ctx.db` から更新し、`ctx.user.id` で実行者を取得する。Workflow は `await ctx.enqueue(...)` で同じトランザクションに登録する。承認例では [初期SQL](../apps/api/src/db/migrations/0000_init.sql) の `@behavior -insert -update` で通常の GraphQL 入力から承認列を除外している。実際の更新権限は RLS が検査する。RLS は同じロールによる直接の SQL 更新と Resolver 経由の更新を区別しない。
3. `apps/api/src/resolvers/` 配下で `defineMutation({...})` の戻り値を default export する。[設定](../apps/api/felix.config.ts) の `graphql.resolvers` に一致するファイルは API 再起動時と `npm run codegen` 時に読み込まれる。[approve.graphql](../apps/web/src/features/invoices/detail/approve.graphql) のように操作を書き、型生成、Hook、ボタンの順でつなぐ。
4. 承認成功時に、返された請求書 ID と更新対象が一致し、承認者 ID と日時が画面に表示されることを確認する。権限不足、二重実行、確認後の変更では更新やキュー登録が増えないこと、通常 CRUD から承認列を変更できないことも確認する。

### 定期処理を追加する

1. 処理名とキュー名を決める。ステップは通常の import で読み込み、DB 接続は SDK に任せる。
2. `apps/api/src/workflows/<機能名>/` に Workflow を置き、再試行する処理を同じ機能の `steps/` に置く。担当者別の読み取りには `ctx.asUser(owner, read)` を使う。ID は認証済みの `ctx.user.id` または集計用の `ctx.activeUserIds()` から取得する。どちらも SDK がステップとして実行する。
3. `defineWorkflow({ name, queue, async run(ctx, ...args) { ... } })` を export する。再試行する処理には `ctx.step("処理名", action, { maxAttempts: 3 })` を使う。
4. 定期実行する場合は `apps/api/src/schedules/daily.ts` を参考に、`defineSchedule({ name, cron, timezone, workflow })` を default export する。`npm run worker` で再起動する。
5. Worker のログで発行元を問わず有効でロールがある担当者ごとの件数・承認件数・合計金額を確認する。
