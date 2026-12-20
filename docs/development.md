# 顧客管理アプリ 開発マニュアル

[手を動かす開発手順はこちら](steps.md)

[構成図と接続手順](../README.md#felix-sample-app) を参照してください。ブラウザの SDK がログインを担当し、API はリクエストごとに Felix Auth でトークンと DPoP 証明を検証し、`users` と `roles` を照合します。

`npm run worker` で別プロセスを起動します。Worker は `crm.users.id`、有効状態、紐づくロールで実行者を確認します。DB 定義、権限、Workflow は `apps/api/src` にまとめています。

PostGraphile の自動 CRUD と操作権限フィールド（`viewerCanXXX`）の対象は `customers` と `invoices` です。承認時は請求書の更新と `dbos` へのキュー登録を同じトランザクションで行い、コミット後に Worker がキューからジョブを取得します。

## ローカルで起動する

初回は [README の起動手順](../README.md#ローカルで試す) に沿ってルートに `.env` を用意し、`npm ci` と `docker compose up -d --wait` を実行する。以下のコマンドもリポジトリ直下で実行する。

1. 新規 DB は `npm run migrate` で構築し、`npm run seed` で初期ロールとデモデータ（顧客4件・請求書3件）を登録する。既存 DB は先に[移行手順](../README.md#旧版からの移行)を確認する。
2. [Felix Auth の接続設定](../README.md#felix-auth-の接続設定)に従い `npm run deploy` を実行する。Felix Auth と [CRM](../README.md#ユーザーの事前登録) に同じ開発用メールで利用者を登録する。
3. `npm start` で [Hono と PostGraphile](https://github.com/felix-platform/felix/blob/3a5cbeb96ebe5b6c7c7c0391f157723a27c7cac2/packages/engine/httpServer.ts) を起動する。API の既定の接続先は `http://127.0.0.1:4080/graphql`。画面の配信は行わない。
4. 別のターミナルで `npm run dev` を実行し、Vite が表示した URL から [請求書一覧](http://127.0.0.1:5173/invoices) を開く。ビルド結果を確認する場合は 開発サーバーを停止し、`npm run build` の後に `npm run preview` を実行する（同じ 5173 番）。

Vite は `/auth` と `/graphql` を API に転送する。

[felix.config.ts](../apps/api/felix.config.ts) の `defineConfig` に API 設定をまとめます。[SDK の CLI](https://github.com/felix-platform/felix/blob/3a5cbeb96ebe5b6c7c7c0391f157723a27c7cac2/packages/sdk/cli.ts) が環境変数を読み込み、コマンドに応じて必要な処理を起動します。

- `name` は `crm` です。Felix Auth はアプリ名で公開クライアントを識別します。Worker 名もこの値から `crm-worker` に決まります。
- `auth.provider` は `felix`。`auth.userProfile.usernameField` は `email` を指定し、確認済みのメールを `crm.users.email` に対応付ける。`active` が有効フラグ。
- [SDK の `felix user create`](https://github.com/felix-platform/felix/blob/3a5cbeb96ebe5b6c7c7c0391f157723a27c7cac2/packages/sdk/createUser.ts) が `auth.userProfile` に従って `crm.users` に利用者を登録します。ログイン処理は未登録の利用者を追加しません。
- `role.via` は Drizzle のプロパティ名 `roleId` です。SDK は外部キーから `roles.id` を特定し、`role.field` に指定した `roles.code` を読みます。API、Worker、seed、登録 CLI で同じ定義を使います。API はリクエストごとに内部 ID、登録メールとの紐付け、有効状態、ロールを確認します。
- [felix.config.ts](../apps/api/felix.config.ts) の `export const db = pgSchema("crm")` が PostgreSQL の名前空間を定義します。[各テーブル](../apps/api/src/db/schema/) はこの `db` を import し、`db.table(...)` で定義します。認証用のテーブルも同じ名前空間に属します。[請求書の RLS](../apps/api/src/db/schema/invoices.ts) も `from ${customers} where ${customers.id} = ${invoices.customerId}` で、顧客の主キーと請求書の顧客 ID を照合します。`${customers.id}` は Drizzle の列定義から `"crm"."customers"."id"` に展開されます。既存データを引き継ぐ場合は、移行 SQL を確認してください。
- `graphql.schema` は `db.schemaName`、`graphql.dbRole` は `app_user` です。[公開設定](https://github.com/felix-platform/felix/blob/3a5cbeb96ebe5b6c7c7c0391f157723a27c7cac2/packages/engine/exposedTablesPlugin.ts) は `graphql.expose` に指定したテーブルだけを自動 CRUD の対象にします。API とスキーマ出力は同じ設定を使います。
- `graphql.resolvers` は設定ファイルからの相対パスで指定します。API 起動時とスキーマ出力時に、SDK が各ファイルの default または末尾が `Plugin` の export を登録します。重複パス、型宣言、`.test.ts`、`.spec.ts` は除外します。各パターンに一致するファイルがない場合やプラグインのないファイルがある場合はエラーになります。補助関数は対象外に置きます。`graphql.plugins` も併用できます。
- [顧客](../apps/api/src/db/schema/customers.ts) と [請求書](../apps/api/src/db/schema/invoices.ts) の各ファイルで、テーブルと一緒に [definePermissions](https://github.com/felix-platform/felix/blob/3a5cbeb96ebe5b6c7c7c0391f157723a27c7cac2/packages/sdk/permissions.ts) を定義します。`rules` は `sql` と `user` を受け取り、顧客の担当者を `${customers.owner} = ${user.id}` で照合します。追加設定に `...permissions.policies()` を渡すと、Drizzle が RLS の移行 SQL を生成し、SDK が API 起動時とスキーマ出力時に同じ定義を検出します。SDK がポリシーの付いた Drizzle テーブルから物理テーブル名を取得するので、`definePermissions` の `table`、権限変数の export、個別のパス指定は不要です。
- `scope.using` が全操作の行範囲です。省略した操作には追加制限が付きません。`insert.withCheck` は登録値、`update.using` は更新前、`update.withCheck` は通常の更新後、`delete.using` は削除前を検査します。更新・削除の条件が対応する `viewerCanUpdate` と `viewerCanDelete` になります。
- `update.actions.Approve` では、更新前の条件と `allow` の両方が真なら `viewerCanApprove` が真になります。RLS は通常の更新後条件、または `allow` とアクションの `withCheck` を満たす行を許可します。承認の場合は承認者の一致と承認日時も検査します。
- `db.schema` は Drizzle Kit と SDK が読むファイルの一覧です。`./felix.config.ts` から名前空間の定義を、`./src/db/schema/*.ts` からテーブル定義を読み込みます。データを書き込む [seeds/](../apps/api/src/db/seeds/) は読み込み対象から外します。
- `npm run generate` と `npm run migrate` は Drizzle Kit に `--config=felix.config.ts` を渡します。`db` には `dialect`（postgresql）、`out`（移行 SQL の出力先）、`dbCredentials.url`（接続先）も明示します。API・Worker・DB 操作用スクリプトもこの接続先を共有します。GraphQL の自動 CRUD は移行済みの PostgreSQL スキーマから生成されます。
- `npm start` は [共通サーバー](https://github.com/felix-platform/felix/blob/3a5cbeb96ebe5b6c7c7c0391f157723a27c7cac2/packages/engine/httpServer.ts) に認証とエンジンを渡します。`PORT` を設定すると `server.port` より優先されます。
- `npm run codegen` は `felix codegen` を呼び出します。SDK が PostGraphile の `exportSchemaSDLPath` に `apps/web/schema.graphql` の絶対パスを指定し、書き込み完了後に GraphQL Code Generator を実行します。認証、HTTP サーバー、DBOSClient は起動しません。

[共通エンジン](https://github.com/felix-platform/felix/blob/3a5cbeb96ebe5b6c7c7c0391f157723a27c7cac2/packages/engine/index.ts) は Hono の `user.id` と `user.role` を `app.owner` と `app.user_role` に渡します。どちらかが空の場合はリクエストを拒否します。DB ロールには設定で指定した固定値を使います。接続先は既定で `DATABASE_URL` です。

### ログイン時の処理

1. `felix deploy` が [Felix Auth](../README.md#felix-auth-の接続設定) に `crm` と戻り先を登録します。`frontend` に指定した `VITE_FELIX_CLIENT_ID` と `VITE_FELIX_ISSUER` が [auth.ts](../apps/web/src/shared/auth.ts) に渡ります。`felix dev` は既存の ID を照会します。
2. [ログインボタン](../apps/web/src/Layout.tsx) から `auth.login()` を呼び出します。Felix Auth で本人確認した後、[main.tsx](../apps/web/src/main.tsx) がルーターの起動前に `auth.handleCallback()` を実行し、PKCE を使って認可コードを交換して元の画面に戻ります。
3. `auth.fetch` が `/auth/me` と [GraphQL](../apps/web/src/shared/graphql.ts) のリクエストにアクセストークンと DPoP 証明を付けます。API が Felix Auth に検証を依頼し、[SDK](https://github.com/felix-platform/felix/blob/3a5cbeb96ebe5b6c7c7c0391f157723a27c7cac2/packages/sdk/databaseAuth.ts) が確認済みメールを小文字に正規化して `crm.users` を検索します。ロールのある有効な行が一つだけ必要です。
4. SDK はトークンと鍵をブラウザの IndexedDB に保存し、期限が近づいたら更新します。`auth.logout()` はローカルの状態を削除してトークンの失効を要求します。同じブラウザの別タブでは画面を再読み込みします。

[users.ts](../apps/api/src/db/schema/users.ts) の `role_id` は [roles.ts](../apps/api/src/db/schema/roles.ts) の主キーを参照する。API はリクエストごとに、Worker は業務データを読むトランザクションごとにロールを結合し、`roles.code` を `app.user_role` に設定する。承認は ADMIN のみ。新規ロールには承認権限が付かない。

`crm.users` と `crm.roles` は `graphql.expose` に含めない。[初期SQL](../apps/api/src/db/migrations/0000_init.sql) でも `REVOKE` と `@behavior -*` を設定している。ユーザー登録は DB への書き込み権限がある運用者が CLI から行う。

### デモ顧客の割り当て

開発用 DB で `npm run seed` を実行する。デモ顧客は無効な仮ユーザー `sato` と `ito` に紐づいている。Felix Auth に登録した別々の開発用アドレスで[事前登録](../README.md#ユーザーの事前登録)する。登録済みの場合はその人の `crm.users.id` を使う。

```sh
npx felix user create --email sato@demo.invalid --name "佐藤" --role ADMIN
npx felix user create --email ito@demo.invalid --name "伊藤" --role MEMBER
```

開発用 DB に接続した管理者が、CLI に表示された CRM 内の ID を使って `psql` で次の例を実行する。伊藤には `demo` を `ito` に変え、伊藤の ID を指定する。この SQL は未割り当てのデモ顧客だけを移し、ユーザーのロールは変更しない。

```sql
\set demo 'sato'
\set user_id '佐藤のCRMユーザーID'
UPDATE crm.customers c SET owner = u.id
FROM crm.users u, crm.users demo
WHERE c.owner = demo.id AND demo.id = :'demo'
  AND demo.id IN ('sato', 'ito') AND demo.email = (demo.id || '@crm.invalid')
  AND NOT demo.active AND u.active AND u.id = :'user_id';
```

別々のブラウザプロファイルでログインして、佐藤に顧客3件、伊藤に1件が表示されることを確認する。以前からログインできていた担当者のデータは移し替える必要がない。

## 1. 変更したいことから探す

| やりたいこと | 最初に開くファイル | 何を決めるか |
|---|---|---|
| 顧客・請求書の項目を変える | [customers.ts](../apps/api/src/db/schema/customers.ts)・[invoices.ts](../apps/api/src/db/schema/invoices.ts) | 型、必須、既定値、外部キー、制約、適用するポリシー |
| 見える行や更新条件を変える | [テーブル別の権限設定](../apps/api/src/db/schema/) | 担当者照合、承認前後の書き込み条件 |
| DB に変更を配る | [apps/api/felix.config.ts](../apps/api/felix.config.ts)・[apps/api/src/db/migrations/](../apps/api/src/db/migrations/) | スキーマの読み込み元、移行 SQL、ロールや権限の変更 |
| API の公開範囲・リクエストの実行者を変える | [felix.config.ts](../apps/api/felix.config.ts) | 公開するテーブル、DB ロール、ユーザーの照合方法、プラグイン登録 |
| 操作権限を GraphQL に公開する | [請求書の権限定義](../apps/api/src/db/schema/invoices.ts)・[共通プラグイン](https://github.com/felix-platform/felix/blob/3a5cbeb96ebe5b6c7c7c0391f157723a27c7cac2/packages/engine/viewerPermissionsPlugin.ts) | 更新・削除・追加アクションから操作権限を生成する |
| 集計などの独自 Query を作る | [invoiceStats.ts](../apps/api/src/resolvers/invoiceStats.ts)・[追加手順](steps.md#集計用の-query-を追加する) | 読み取り専用の Drizzle と実行ユーザーを使った集計 |
| 承認などの業務操作を作る | [approveInvoice.ts](../apps/api/src/resolvers/approveInvoice.ts) | Mutation の入出力、同時更新の検知、更新処理 |
| 画面・ナビを増やす | [main.tsx](../apps/web/src/main.tsx)・[Layout.tsx](../apps/web/src/Layout.tsx) | URL、画面登録、共通レイアウト、担当者選択 |
| 表示や入力を変える | [請求書詳細](../apps/web/src/features/invoices/detail/page.tsx)・[InvoiceEditor](../apps/web/src/features/invoices/components/InvoiceEditor.tsx)・[共通UI](../apps/web/src/shared/ui.tsx) | React、Astryx、Tailwind CSS による表示と操作 |
| 取得項目や保存内容を変える | [詳細Query](../apps/web/src/features/invoices/detail/query.graphql)・[編集操作](../apps/web/src/features/invoices/components/InvoiceEditor.graphql) | 画面が要求するフィールドと変数 |
| 取得・更新後の再表示を変える | [詳細hooks](../apps/web/src/features/invoices/detail/hooks.ts)・[編集hooks](../apps/web/src/features/invoices/components/hooks.ts) | 画面固有の整形・エラー・再取得のタイミング |
| 取得処理を共通化する | [queries.ts](../apps/web/src/shared/queries.ts) | キー生成、キャンセル、一覧の欠損処理、担当者単位のキャッシュ無効化 |
| 全画面の通信設定を変える | [graphql.ts](../apps/web/src/shared/graphql.ts)・[owner.ts](../apps/web/src/shared/owner.ts) | [認証付き通信](../apps/web/src/shared/auth.ts)、担当者の React Context |

## 2. 何がいつ生成されるか

### 初期SQLとデモデータ

デフォルト権限を含む移行履歴を [0000_init.sql](../apps/api/src/db/migrations/0000_init.sql) に統合した。テーブル、外部キー、インデックス、RLS、`app_user` の権限、PostGraphile の承認列設定をこの1本で作成する。

[index.ts](../apps/api/src/db/seeds/index.ts) は DB 接続とトランザクションを管理する。`crm.roles` に登録する初期ロールは [masters.ts](../apps/api/src/db/seeds/masters.ts) に、デモ用の仮ユーザー・顧客・請求書は [demo.ts](../apps/api/src/db/seeds/demo.ts) に記述する。デモデータを入れない環境では、初期化処理から `seedMasters(tx)` だけを呼び出す。

- **既存DB**　旧 `0003_email_login` と統合後の `0000_init` は `_journal.json` の `when` が同じなので、旧 `0003` まで適用済みの DB に初期 SQL は再適用されない。旧 `0000`〜`0002` で止まっている場合は[移行手順](../README.md#旧版からの移行)を参照する。
- **新規テーブル**　同じロールで作る `crm` のテーブルには `app_user` の CRUD 権限が自動付与される。自動 CRUD を GraphQL に公開する場合は `graphql.expose` に追加する。列を制限する場合は同じ移行でテーブル単位の対象権限を REVOKE してから、許可列だけに GRANT する。既存の `crm.invoices` は列単位のまま維持する。
- **次の変更**　[テーブル定義](../apps/api/src/db/schema/) や [RLS の定義](../apps/api/src/db/schema/invoices.ts) を変更し、以下の手順で差分を追加する。Drizzle の [meta](../apps/api/src/db/migrations/meta/) には差分比較用のスナップショットと移行順を記録する `_journal.json` がある。どちらも SQL と一緒に Git で管理する。

### 変更を反映するコマンド

| タイミング | 入力 → 出力 | Git での扱い |
|---|---|---|
| `npm run generate` | Drizzle の定義と過去のスナップショット → `apps/api/src/db/migrations/` の SQL とメタデータ | SQL をレビューし両方コミット |
| `npm run migrate` | 未適用の移行 SQL → PostgreSQL の実テーブル・ポリシーなど | 適用済み SQL の変更は避け、次の移行で修正 |
| `npm run seed` | `seedMasters(tx)` で不足するロールを補い、同じトランザクションで `seedDemo(tx)` を実行 | 顧客が登録済みならデモ投入をスキップ |
| サーバー起動 | PostGraphile が実DBの `crm` と登録プラグインを読み、メモリ上で GraphQL API を構築 | CRUD の Resolver ファイルは出力されない |
| `npm run codegen` | DB から出力したスキーマと手書きの `apps/web/src/features/**/*.graphql` → [型と型付きドキュメント](../apps/web/src/generated/) | 再生成してコミット。直接編集しない |
| `npm run build` | 型チェック後に Vite が画面を `apps/web/dist/` にビルド | 配信用。Git 管理外 |

**Drizzle の定義だけ編集しても API は変わらない。** DB に適用してサーバーを再起動する。画面で使う項目は開発者が選ぶ。GraphQL の操作を変更したら、DB の適用後に `npm run codegen` を実行する。

## 3. 画面からDBまで追う

### 顧客ごとの請求書集計を表示する

[集計 Resolver](../apps/api/src/resolvers/invoiceStats.ts) は [defineQuery](https://github.com/felix-platform/felix/blob/3a5cbeb96ebe5b6c7c7c0391f157723a27c7cac2/packages/sdk/query.ts) の読み取り専用 `ctx.db` を使う。SDK が PostGraphile の接続を `drizzle(client.rawClient)` に渡すため、顧客と請求書の両方にログインユーザーの RLS が適用される。引数を省略すると閲覧できるすべての顧客を返し、UUID を指定するとその顧客だけを返す。戻り値は常に配列になる。

`returns` には顧客ごとの集計結果を定義する。結果の `customerId` は `customers.id` の型（`UUID!`）を引き継ぐ。入力には `nullable(customers.id)` を使い、`customerId` を任意（`UUID`）にする。ほかに入力項目がないので `input` ごと省略できる。

Drizzle で顧客と請求書を1回だけ `leftJoin` し、`groupBy(customers.id, approved)` で顧客ごとに承認済みと未承認に分ける。`approved` は `isNotNull(invoices.approvedAt)` で判定する。DB から返るのは顧客あたり最大2行。請求書がない場合は `count(invoices.id)` が 0、`sum(invoices.amount)` が `null` になる。

Resolver は `byCustomer` で顧客ごとの件数と金額を合算し、承認済みの行から承認分の内訳を設定する。金額は `null` を `"0"` に置き換え、`BigInt` で加算して文字列で返す。請求書がない顧客も 0件・0円で返る。

- [顧客一覧](../apps/web/src/features/customers/list/query.graphql) は `allCustomers` と引数なしの `invoiceStats` を1回のリクエストにまとめる。[Hook](../apps/web/src/features/customers/list/hooks.ts) は顧客 ID で結果を対応付ける。行を開くと [CustomerInvoices](../apps/web/src/features/invoices/components/InvoiceSummary.graphql) で該当顧客の明細だけを取得する。
- [顧客詳細](../apps/web/src/features/customers/detail/query.graphql) は `invoiceStats(input: { customerId: $rowId })` で1社に絞る。[Hook](../apps/web/src/features/customers/detail/hooks.ts) は配列の先頭を使い、対象がない場合は `null` を返す。[InvoiceStats.tsx](../apps/web/src/features/customers/detail/InvoiceStats.tsx) で全体と承認済みの差を未承認として表示する。合計は GraphQL の `Int` の上限を超えることがあるため、円単位の文字列で受け取り `BigInt` で計算する。
- 顧客・請求書の保存や削除が成功したときと、請求書の承認処理が完了したときに、[useInvalidateCrmQueries](../apps/web/src/shared/queries.ts) が返す関数を呼ぶ。`["crm", owner]` で始まるキーをまとめて無効化するため、請求先を変えた場合は変更前後の顧客の集計が更新される。別の担当者や `["session"]` のキャッシュは対象外。
- 画面の円表示には [yen](../apps/web/src/features/invoices/format.ts) を使う。請求書一覧では、検索条件に合った行だけを `BigInt` で合計してから整形する。

### 請求書詳細を開く

1. `/invoices/$id` の [page.tsx](../apps/web/src/features/invoices/detail/page.tsx) が URL の UUID を `useInvoice(rowId)` に渡す。`useCrmQuery` が `Owner` から担当者 ID を取得する。キャッシュキーは `["crm", owner, "InvoiceDetail", { rowId }]`。同じ URL でも担当者ごとに分かれる。
2. [query.graphql](../apps/web/src/features/invoices/detail/query.graphql) の `invoiceByRowId` で請求書と `customerByCustomerId` を一度に要求する。逆方向は [顧客詳細](../apps/web/src/features/customers/detail/query.graphql) の `invoicesByCustomerId`。どちらも `invoices.customer_id → customers.id` の外部キーから生まれる。
3. Hono が Felix Auth にトークンと DPoP 証明の検証を依頼し、登録済みかつ有効なユーザーを確認する。PostGraphile に `role = app_user`、`app.owner = ユーザーID`、`app.user_role = CRMロール` を渡す。
4. `ownCustomers` が定義する RLS ポリシー `own_customers` は `customers.owner = current_setting('app.owner', true)` で絞る。`ownInvoices` が定義する `own_invoices` はその顧客が見えるかを `EXISTS` で確認する。請求書に担当者を二重保存していない。

たとえば佐藤の顧客に紐づく請求書の URL を伊藤で開いても、親顧客が見えないため明細を取得できない。キャッシュの分離は画面の取り違えを防ぎ、DB の RLS が実際の行アクセスを制限する。

### 操作ボタンの表示を変更する

[請求書詳細の Query](../apps/web/src/features/invoices/detail/query.graphql) は請求書と一緒に次の値を取得する。[詳細画面](../apps/web/src/features/invoices/detail/page.tsx) はボタンと対応するダイアログを同じフラグで制御する。

| Invoice のフィールド | 担当する請求書での条件 |
|---|---|
| `viewerCanUpdate` | 承認日時と承認者がともに未設定 |
| `viewerCanDelete` | 承認日時が未設定 |
| `viewerCanApprove` | 承認日時と承認者がともに未設定で、実行者が ADMIN |

他の担当者の行は既存の RLS で取得対象から外れる。[権限定義](../apps/api/src/db/schema/invoices.ts) を Drizzle が移行 SQL の生成時に使い、[createViewerPlugin](https://github.com/felix-platform/felix/blob/3a5cbeb96ebe5b6c7c7c0391f157723a27c7cac2/packages/engine/viewerPermissionsPlugin.ts) が取得 SQL の組み立てに使う。DB のポリシーを直接変更しても API の式は変わらない。権限の変更は共通定義を編集し、`npm run generate`、SQL の確認、`npm run migrate`、API 再起動の順に反映する。取得後に状態が変わる場合もあるので、更新時は RLS が再判定する。

### 「承認する」を押す

[承認 Mutation](../apps/api/src/resolvers/approveInvoice.ts) は `input` と `returns` に [invoices](../apps/api/src/db/schema/invoices.ts) の列を直接指定する。SDK が [列の型と必須指定](https://github.com/felix-platform/felix/blob/3a5cbeb96ebe5b6c7c7c0391f157723a27c7cac2/packages/sdk/fields.ts) を読み取る。`id` は入力の `rowId` では `UUID!`、結果の `invoiceId` では承認できなかったときに `null` を返すため `nullable(invoices.id)` で `UUID` にする。`success` は処理結果なので `"Boolean!"` と明記する。

1. [詳細画面](../apps/web/src/features/invoices/detail/page.tsx) は `viewerCanApprove` が真のときに承認ボタンを表示する。[approve.graphql](../apps/web/src/features/invoices/detail/approve.graphql) が確認時の ID、顧客ID、金額、件名、発行日を送る。
2. [Resolver](../apps/api/src/resolvers/approveInvoice.ts) は [defineMutation](https://github.com/felix-platform/felix/blob/3a5cbeb96ebe5b6c7c7c0391f157723a27c7cac2/packages/sdk/mutation.ts) から渡される `ctx.db` を使う。SDK は PostGraphile のトランザクション内で `drizzle(tx.rawClient)` を作り、`ctx.enqueue()` にも同じ接続を使う。Resolver で別の接続やトランザクションを作る必要はない。
3. Resolver は `ctx.user.id` を承認者として、未承認かつ確認内容が一致する行を更新する。Drizzle の `.returning()` で更新した行の ID、承認者 ID、承認日時を取得する。確認後の金額変更や二重承認で更新が0件なら、キューに登録しない。
4. RLS は担当顧客に限定し、更新前は未承認であること、更新後は未承認のままか、ADMIN 本人が承認日時と自分のユーザー ID を記録したことを検査する。承認済みの請求書は編集・削除できない。DB の権限エラー（SQLSTATE `42501`）ではロールバック後に `onForbidden` を呼び、その他の例外は再送出する。
5. PostGraphile の通常の登録・更新入力には承認列を含めない。承認者権限を持つ直接の SQL 更新と Resolver 経由の更新は RLS では区別しない。確認内容との照合は Resolver が担う。
6. `approveInvoice` は `ApproveInvoiceResult!` を返す。更新とキュー登録に成功すると `success` は `true` になり、`invoiceId`、`approvedBy`、`approvedAt`（ISO 8601 文字列）が入る。更新が0件のときと `onForbidden` では `success` が `false`、ほかの3項目が `null` になる。
7. [useApproveInvoice](../apps/web/src/features/invoices/detail/hooks.ts) は `success`、請求書 ID の一致、承認者と日時の有無を確認する。成否にかかわらず顧客・請求書のキャッシュを無効化する。成功時は再取得を待たずに承認者と日時を表示する。失敗時は再取得が終わるまで操作を無効にする。

**信頼する範囲**　直接 SQL を実行できる人はセッション設定値を変更できる。DB 接続情報はブラウザに渡さない。CRM 側の即時停止には `crm.users.active` を false にする。

## 4. DBOS による非同期処理

担当者別の日次集計と承認後のファイル生成には別プロセスで `npm run worker` を起動します。[操作例](../README.md#請求書集計を試す)も参照してください。

- `defineWorkflow` に処理名とキュー名を指定します。承認処理は `ctx.enqueue(prepareInvoice, invoice.id, ctx.user.id)` で登録し、引数の型は `run` から推論されます。
- SDK は API 起動時に `DBOSClient.create()` で作成したクライアントを GraphQL のコンテキストに渡します。SIGINT・SIGTERM で HTTP サーバーを閉じると、SDK が `dbos.destroy()` を呼び、エンジンと認証用 DB プールも解放します。
- `npm run worker` は [設定](../apps/api/felix.config.ts) の `worker` を [SDK](https://github.com/felix-platform/felix/blob/3a5cbeb96ebe5b6c7c7c0391f157723a27c7cac2/packages/sdk/worker.ts) に渡します。パスは設定ファイルのディレクトリ基準です。Workflow と Schedule のモジュールを読み込んでから DBOS を起動し、`defineWorkflow` のキューを登録し、`defineSchedule` の設定を適用します。終了時は DBOS 停止後に SDK が Worker の DB プールを閉じます。API から Workflow を import しても Worker の初期化は走りません。
- Worker 起動時に `apps/api/src/schedules/daily.ts` が毎日日本時間9時の定期実行を登録します。`dailyReport.ts` は発行元を問わず有効でロールがある担当者ごとに `invoiceReport.ts` を呼び、結果をログに出します。
- `invoiceReport.ts` は `steps/summarize.ts` を最大3回試行します。SDK の `ctx.asUser` が読み取り専用トランザクションで担当者の RLS を適用します。

### 承認後の下書き生成

1. `approveInvoice.ts` は RLS を通して1件更新した場合のみ、`await ctx.enqueue(...)` を呼びます。SDK が同じ接続で DBOS に登録します。承認からキュー登録まで `app_user` のまま実行し、失敗時はトランザクションごとロールバックします。
2. `apps/api/src/workflows/invoices/prepareInvoice.ts` が `crm-invoices` キューの処理を実行します。`steps/loadInvoice.ts` が担当者の RLS で承認済み請求書と実行時点の顧客情報を取得します。
3. `steps/writeDraft.ts` が `createPdf.ts` で作成した PDF と Nodemailer のストリーム出力をローカルに保存します。再試行でも同じ請求書 ID のファイルを置き換えます。

### DBOS のキュー登録権限

`npm run migrate` は Drizzle で `app_user` を作成した後、[dbos.ts](https://github.com/felix-platform/felix/blob/3a5cbeb96ebe5b6c7c7c0391f157723a27c7cac2/packages/sdk/dbos.ts) で `DBOS.migrate` を実行し、管理テーブルの作成後に権限を付与します。既存DBにも再適用できます。

- `workflow_status` は登録列の INSERT、競合判定と RETURNING に必要な列の SELECT、競合時に同じ値を書き戻す `creator_xid` の UPDATE に限定します。
- `workflow_input` は ID と入力の INSERT、競合判定用の ID の SELECT のみです。
- 列権限はキュー別・担当者別の制限ではありません。DBOS SDK 更新時は登録 SQL の列と権限を照合し、承認からファイル生成まで確認してください。既存の独自 GRANT は取り消しません。
