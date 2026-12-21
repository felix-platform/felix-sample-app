# Felix Sample App

[Felix SDK](https://github.com/felix-platform/felix) を使った顧客管理のサンプルです。[API](apps/api/package.json) と [Web](apps/web/package.json) は、[GitHub Releases で配布する `@felix/sdk` v0.29.0](https://github.com/felix-platform/felix/releases/tag/v0.29.0) を使います。`npm ci` で CLI も入るため、SDK 本体のクローンや個別ビルドは不要です。

[開発手順｜請求書に備考を追加する](docs/steps.md) ・ [責務の早見表と処理の流れ](docs/development.md)

顧客と請求書を管理し、Felix Auth にログインして閲覧範囲や承認権限を確認できるデモです。PostGraphile v5 が PostgreSQL 17 のテーブルと外部キーから CRUD と関連フィールドを生成します。[顧客ごとの請求書集計](apps/api/src/resolvers/invoiceStats.ts) は `defineQuery` で実装しています。Drizzle で顧客と請求書を1回だけ `LEFT JOIN` し、顧客別・承認状態別に件数と金額を集計します。Resolver が顧客ごとに1件にまとめた結果を、一覧と詳細に表示します。請求書の承認は `defineMutation` で定義し、`ctx.db` と `ctx.enqueue()` で更新とキュー登録をまとめます。[設定](apps/api/felix.config.ts) の `graphql.resolvers` で `src/resolvers/**/*.ts` を自動登録し、`db.schema` で Drizzle Kit の読み込み元を指定します。移行 SQL の生成と適用も同じ `felix.config.ts` を使います。[共通プラグイン](https://github.com/felix-platform/felix/blob/v0.29.0/packages/engine/viewerPermissionsPlugin.ts) が [請求書テーブル](apps/api/src/db/schema/invoices.ts) に付けた `definePermissions` のルールを自動検出して `viewerCan...` フィールドを生成します。

**認証**　環境ごとに [Felix Auth にアプリを登録](#felix-auth-の接続設定)し、公開 ID と発行元を Web と API に設定します。Felix Auth で本人を確認し、[事前登録](#ユーザーの事前登録)した有効な CRM ユーザーだけがログインできます。

```mermaid
flowchart LR
  Admin["管理者"] -->|アプリ名とコールバック URL を登録| Auth["Felix Auth"]
  Admin -->|公開 ID と発行元| Env["環境別の設定"]
  Env -->|ビルド時| Web["ブラウザ SDK"]
  Env -->|起動時| API["CRM API"]
  Web <-->|ログインとトークン更新| Auth
  Web -->|トークンと DPoP 証明| API
  API -->|トークンと DPoP 証明を検証| Auth
  API -->|ユーザーと権限を照合| DB[("PostgreSQL")]
  Worker["CRM Worker"] -->|ジョブを取得| DB
```

`npm run worker` で `crm-worker` を別プロセスとして起動します。Worker は `crm.users.id`、有効状態、紐づくロールで実行者を確認します。DB 定義、権限、Workflow は `apps/api/src` にまとめています。

PostGraphile の自動 CRUD と操作権限フィールド（`viewerCanXXX`）の対象は `customers` と `invoices` です。承認時は請求書の更新と `dbos` へのキュー登録を同じトランザクションで行い、コミット後に Worker がキューからジョブを取得します。

## Felix Auth の接続設定

ローカル・ステージング・本番で、それぞれ初回に管理者がアプリを登録します。`npm run dev` と GitHub Actions は登録内容を変更しません。公開クライアントのため `client_secret` は使いません。

1. 対象環境の Felix Auth で「アプリケーション」→「アプリケーションを作成」を開きます。
2. 「Felix SDK（公開クライアント）」を選び、アプリケーション名（例 `crm`）と下表のコールバック URL を1件入力して「作成」を押します。
3. 発行された公開クライアント ID を下表の設定先に保存します。後から「認証情報」タブでも確認できます。

| 環境 | コールバック URL | 公開 ID の設定先 |
| --- | --- | --- |
| ローカル | `http://127.0.0.1:5173/` | リポジトリ直下の `.env` |
| [Azure](infra/azure/README.md) | 対象環境の Terraform 出力 `callback_url` | GitHub Environment の Variables（`staging` または `production`） |
| [AWS](infra/aws/README.md) | 対象環境の Terraform 出力 `callback_url` | GitHub Environment の Variables（`aws-staging` または `aws-production`） |

ローカルでは、Felix Auth 側で専用の PostgreSQL への移行とビルドを済ませ、`ORIGIN=http://localhost:4318 FELIX_LOCAL_INBOX=1 npm start` で起動します。開発用アドレス（例 `dev@crm.invalid`）を使うと、確認コードは Felix Auth の `.local/otp` に保存されます。外部にメールは送りません。

[ローカルの DB 設定](#ローカルで試す)を残して、発行画面の「.env をコピー」で次の5行を追加します。既にキーがある場合は値を置き換えてください。

```dotenv
VITE_FELIX_IDP_ISSUER=http://localhost:4318
VITE_FELIX_IDP_CLIENT_ID=<管理画面で発行した公開ID>
FELIX_IDP_ISSUER=http://localhost:4318
FELIX_IDP_CLIENT_ID=<管理画面で発行した公開ID>
APP_ORIGIN=http://127.0.0.1:5173
```

[felix.config.ts](apps/api/felix.config.ts) の `auth.provider` は `"felix"` です。[ブラウザ SDK](apps/web/src/shared/auth.ts) は `import.meta.env` の `VITE_FELIX_IDP_ISSUER` と `VITE_FELIX_IDP_CLIENT_ID` を直接使い、認可コード・PKCE・DPoP でログインします。API はトークン検証に `FELIX_IDP_ISSUER` と `FELIX_IDP_CLIENT_ID` を使います。両方に同じ発行元と公開 ID を指定し、Web にシークレットを含めないでください。

アプリの URL を変更する際は、管理画面のコールバック URL と `APP_ORIGIN` を揃えてください。発行元とアプリには別のホスト名を使います。

### GitHub Actions で配備する

[Deploy](.github/workflows/deploy.yml) は `main` をステージング、`release` を本番に対応させます。PR ではコンテナをビルドし、[Felix の差分判定](https://github.com/felix-platform/felix/tree/d82b76527b197cb46f01315f587f133440ecd553/infra#デプロイの振り分け)でアプリとインフラの変更が混在していないか確認します。混在した場合は配備を中止します。

| 変更したファイル | 対象ブランチへの push 後 |
| --- | --- |
| `apps/`（移行 SQL を含む）、Dockerfile、ルートの npm 設定など | 新しいイメージで DB 移行を実行し、成功後に Web・API・Worker を CLI で更新します。Terraform は実行しません。 |
| `infra/<cloud>/<環境>/`、`infra/<cloud>/modules/`、`infra/modules/` | 基盤の自動適用が有効なら、対象環境の Terraform 計画を確認して1回適用します。 |
| ドキュメント、別環境、初期構築用の `infra/<cloud>/apps/`、配備設定だけ | アプリも基盤も更新しません。 |

![main から STG、release から本番へ同じ手順で配備](docs/branch-deploy.png)

1. [Azure](infra/azure/README.md) または [AWS](infra/aws/README.md) の手順に従って、環境ごとに基盤の `felix_idp_issuer` と GitHub Environment の `FELIX_IDP_CLIENT_ID` を設定します。配備ジョブが Web のビルド引数と API の環境変数に渡すので、GitHub に `VITE_*` を別途登録する必要はありません。
2. 配備先のクラウドを、リポジトリの Settings → Secrets and variables → Actions → Variables で `DEPLOY_CLOUD` に一度だけ設定します。値は `azure` または `aws` です。未設定ならどちらにも配備しません。

基盤の自動適用は初期状態で無効です。[基盤用の GitHub Environment](https://github.com/felix-platform/felix/tree/d82b76527b197cb46f01315f587f133440ecd553/infra#基盤を配備する) に環境別の OIDC 権限・state 保存先・`TF_INFRA_VARS_JSON` を設定し、対象ブランチと承認者を指定してから、リポジトリ変数 `AUTO_APPLY_INFRA` を `true` にします。アプリの配備用 ID に Terraform state へのアクセス権は不要です。

配備ジョブは公開 ID の有無と形式を確認します。発行元・ID・戻り先の組み合わせは、配備後にログインして確認します。公開 ID や発行元を変更した場合は Web を再ビルドし、API と一緒に配備してください。ローカルでは `npm run dev` を再起動します。

### ユーザーの事前登録

CRM と Felix Auth の登録順は自由です。`felix user create` には `crm.roles` に登録済みのロールを指定します。新規 DB では先に `npm run migrate`、`npm run seed` の順で実行してください。

最初の管理者も次のコマンドで登録できます。DB への書き込み権限を持つ運用者がリポジトリ直下で実行してください。必要な接続設定は `DATABASE_URL` だけです。API と Worker は停止したままで構いません。

```sh
npx felix user create --email dev@crm.invalid --role MEMBER
npx felix user create --email admin@crm.invalid --role ADMIN
```

[登録 CLI](https://github.com/felix-platform/felix/blob/v0.29.0/packages/sdk/createUser.ts) はメールを小文字にそろえて `crm.users` に保存します。Felix Auth への問い合わせやアカウント作成は行いません。既存のメールを再指定してもロールは変更されません。

[設定](apps/api/felix.config.ts) の `auth.userProfile.usernameField: "email"` に従い、リクエストごとに Felix Auth が返す確認済みの `email` を `crm.users.email` と照合します。

- `email_verified: true` があり、有効な利用者とロールが一意に決まった場合にログインできます。未登録や無効の場合は拒否し、自動登録はしません。
- Felix Auth でメールの確認を済ませてください。
- 同じメールを使う別のアカウントも同じ CRM ユーザーに対応します。メールを他の人へ再割り当てする前に、旧ユーザーを無効化し、アドレスの紐づけを見直してください。

新規ユーザーの顧客一覧は空です。`customers.owner` は `users.id` を参照します。`npm run seed` で作る `sato` と `ito` は無効な仮ユーザーです。[デモ顧客の割り当て](docs/development.md#デモ顧客の割り当て)を参照してください。

## ディレクトリ構成

npm workspaces を使います。以下の手順はすべてリポジトリ直下で実行します。依存関係は各 workspace の package.json に定義し、ロックファイルと .env はルートに置きます。

| 場所 | 役割 |
|---|---|
| [apps/web](apps/web) | React・Vite、Astryx・Tailwind CSS、TanStack Router・Query、GraphQL 操作と型生成 |
| [apps/api](apps/api) | 認証とエンジンの設定、API の起動、顧客別の請求書集計と承認 |
| [apps/api/src/workflows](apps/api/src/workflows) | Workflow の実装と API・Worker 共通のキュー名、処理名、入出力型 |
| [apps/api/felix.config.ts](apps/api/felix.config.ts) | PostgreSQL の名前空間、DB 接続、認証、GraphQL、Worker の設定 |
| [apps/api/src/db/schema](apps/api/src/db/schema) | API と Worker が共有するテーブル定義、外部キー、RLS |
| [apps/api/src/db/migrations](apps/api/src/db/migrations) | Drizzle Kit が生成する移行 SQL と差分検出用の `meta/` |
| [apps/api/src/db/seeds](apps/api/src/db/seeds) | ロールの初期化とデモデータの投入 |

既存のチェックアウトを更新した場合も、最初に `npm ci` を実行してワークスペースをリンクしてください。旧版から更新する場合は、移行前に[既存DBの扱い](#初期化と既存dbの扱い)を確認してください。

### Felix 本体で管理するコード

| 場所 | 役割 |
|---|---|
| [Worker](https://github.com/felix-platform/felix/blob/v0.29.0/packages/sdk/worker.ts) | `defineWorkflow` と `defineSchedule` による定期実行と請求書集計 |
| [packages/engine](https://github.com/felix-platform/felix/tree/v0.29.0/packages/engine) | Hono の起動、PostGraphile の初期化、RLS 用の設定、操作権限フィールド、スキーマ出力 |
| [packages/sdk](https://github.com/felix-platform/felix/tree/v0.29.0/packages/sdk) | [felix.config.ts](apps/api/felix.config.ts) を読み、[CLI](https://github.com/felix-platform/felix/blob/v0.29.0/packages/sdk/cli.ts) から API・Worker 起動、DB 移行、型生成を実行。Resolver に Drizzle を提供 |
| [packages/auth](https://github.com/felix-platform/felix/tree/v0.29.0/packages/auth) | Felix Auth への検証依頼、Hono の認証ミドルウェア |
| [packages/browser](https://github.com/felix-platform/felix/tree/v0.29.0/packages/browser) | ログイン、トークン更新、認証付き API リクエスト、ログアウト |

## ローカルで試す

Node.js 22.20 以上、Git、Docker Compose v2、openssl を使います。初回のみ以下を実行します。既存の `.env` は保持します。

```sh
if [ ! -e .env ]; then
  pw=$(openssl rand -hex 20) || exit 1
  printf 'POSTGRES_PASSWORD=%s\nDATABASE_URL=postgres://postgres:%s@127.0.0.1:55432/crm_demo\n' "$pw" "$pw" > .env
fi
npm ci
docker compose up -d --wait db
npm run migrate
npm run seed
```

[Felix Auth の接続設定](#felix-auth-の接続設定)と[ユーザーの事前登録](#ユーザーの事前登録)を済ませ、CRM を次のコマンドで起動します。

```sh
npm run dev
```

[CRM](http://127.0.0.1:5173/) から登録済みのアカウントでログインします。Worker を使う場合だけ、別のターミナルで `npm run worker` を実行します。

Ctrl+C で API と Vite が停止します。DB は `docker compose stop db` で停止できます。次回は DB と Felix Auth を起動してから `npm run dev` を実行します。

Compose で全コンテナを試す場合は、初回の登録後に CRM の開発サーバーと Worker を停止し、`.env` に `RUNTIME_DB_PASSWORD`（`openssl rand -hex 20` の出力）を追加して `docker compose up -d --build --wait` を実行します。ローカルの Felix Auth は起動したままにします。

## Felix CLI

`npm ci` 後、ルートから `npm exec -- felix --help` でコマンド一覧を確認できます。CLI はルートの `.env` を読み込みます。既存の環境変数が優先されます。

| npm | CLI（リポジトリのルートで実行） |
|---|---|
| `npm start` | `npm exec -- felix start` |
| `npm run worker` | `npm exec -- felix worker` |
| `npm run dev` | `npm exec -- felix dev` |
| `npm run build` | `npm run typecheck` の後に `npm run build --workspace @crm/web` |
| `npm run generate` | `npm exec -- felix generate` |
| `npm run migrate` | `npm exec -- felix migrate` |
| `npm run codegen` | `npm exec -- felix codegen` |
| [ユーザーの事前登録](#ユーザーの事前登録) | `npm exec -- felix user create --email admin@crm.invalid --role ADMIN` |

スキーマだけ出力する場合は `npm exec -- felix export-schema` を使います。設定の明示例は `npm exec -- felix generate --config apps/api/felix.config.ts --name add_memo` です。

## 初期化と既存DBの扱い

新規 DB は `npm run migrate` で [0000_init.sql](apps/api/src/db/migrations/0000_init.sql) を適用し、テーブル、RLS、アプリが使う DB ロール `app_user` とその権限を作成します。

`npm run seed` で [masters.ts](apps/api/src/db/seeds/masters.ts) が `crm.roles` に `ADMIN` と `MEMBER` を登録します。既存のロールは変更しません。続いて同じトランザクションで [demo.ts](apps/api/src/db/seeds/demo.ts) を呼び出し、顧客が 0 件の場合だけデモデータを投入します。

デモデータが不要な環境では、初期化処理で Drizzle の接続 `db` を使い、`await db.transaction(seedMasters)` だけを実行できます。すでに初期ロールが揃っている DB では再登録は不要です。

### 旧版からの移行

統合前の `0003_email_login` まで適用済みなら、現行版でそのまま `npm run migrate` を実行できます。初期 SQL は再実行されません。既存の `drizzle.__drizzle_migrations` は変更しないでください。

適用状況が不明な場合は、対象 DB で次の値を確認します。旧 `0003` と新しい初期 SQL の `created_at` はどちらも `1797608187009` です。

```sql
SELECT max(created_at) FROM drizzle.__drizzle_migrations;
```

**旧 `0000`〜`0002` の途中で止まっている DB** は、先に[統合直前の版 `d0e8f1d`](https://github.com/felix-platform/felix-sample-app/tree/d0e8f1d53d64289ae40808bba8acce544910b7cb)で旧 `0003` まで適用してください。既存のユーザー ID、担当顧客、ロールは維持されます。

1. API と Worker を停止して DB をバックアップし、統合直前の版で `npm ci` を実行します。接続先の `DATABASE_URL` を確認します。
2. 旧 `crm.users` に実ユーザーがいる場合は、以下の例の値を置き換え、無効な行も含めて本人確認済みのメールを一意な小文字で設定します。無効なデモ用の `sato` と `ito` は旧 `0003` が補完します。

```sql
ALTER TABLE crm.users ADD COLUMN IF NOT EXISTS email text;
SELECT id, name, issuer, subject, active FROM crm.users WHERE email IS NULL;

UPDATE crm.users SET email = 'owner@example.com'
WHERE id = 'existing' AND issuer = 'https://auth.example.org'
  AND subject = 'password:existing' AND email IS NULL;
```

3. 統合直前の版で `npm run migrate` を実行し、上の確認 SQL で `1797608187009` を確認します。旧 `0003` はメールの制約を適用してから `issuer` と `subject` を削除します。
4. 現行版に戻って `npm ci` と `npm run migrate` を実行し、[Felix Auth の設定](#felix-auth-の接続設定)を確認して API と Worker を起動します。メール照合への切り替え後は再ログインが必要です。

## 実装

[デフォルト権限](apps/api/src/db/migrations/0000_init.sql) の適用後、同じマイグレーションロールが `crm` に作る新規テーブルには `app_user` の CRUD 権限が自動で付きます。RLS はテーブルごとに定義してください。既存の請求書の列権限は維持します。

既存DBでも API 更新前に `npm run migrate` を実行してください。Drizzle の適用後に [dbos.ts](https://github.com/felix-platform/felix/blob/v0.29.0/packages/sdk/dbos.ts) が DBOS の管理テーブルを準備し、承認時のキュー登録に必要な列権限を `app_user` に付与します。

- [felix.config.ts](apps/api/felix.config.ts) で `export const db = pgSchema("crm")` と名前空間を定義します。[apps/api/src/db/schema/](apps/api/src/db/schema/) では `db.table(...)` と行単位のポリシーを同じファイルに書きます。変更時は `npm run generate` で SQL を生成し、レビューしてから `npm run migrate` で適用します。[初期SQL](apps/api/src/db/migrations/0000_init.sql) に DB ロール `app_user` の作成・権限付与・PostGraphile の列設定を含めています。初回は専用の空の PostgreSQL 環境を使ってください。
- [共通サーバー](https://github.com/felix-platform/felix/blob/v0.29.0/packages/engine/httpServer.ts) で Origin、アクセストークンと DPoP 証明を検証し、[felix.config.ts](apps/api/felix.config.ts) の `graphql.expose` で `crm` 内の `customers` と `invoices` だけを自動 CRUD の対象にします。新しいテーブルは [公開リストに追加](docs/steps.md#新しいテーブルを追加する) するまで対象外です。`graphql.dbRole` は `app_user`、`app.owner` は登録したユーザー ID、`app.user_role` は `ADMIN` または `MEMBER` です。
- [React 画面](apps/web/src/features) は Tailwind CSS と TanStack Router を使用。会社名から顧客詳細（`/customers/$id`）を開けます。
- [TanStack Query](apps/web/src/shared/queries.ts) は担当者別に GraphQL の取得結果をキャッシュします。変更時は `["crm", owner]` で始まるキーをまとめて無効化し、表示中のデータを再取得します。

## コードの整形と検査

ルートで `npm run format` を実行すると、Prettier が `apps/` 配下の TypeScript、TSX、GraphQL、CSS、JSON などを一括整形します。書き換えずに確認する場合は `npm run format:check` を使います。[共通設定](.prettierrc.json) と [除外設定](.prettierignore) を使用し、GraphQL の生成物、DB 移行履歴、ビルド出力は整形しません。

ルートで `npm run lint` を実行すると、[共通設定](eslint.config.ts) で `apps/web`、`apps/api` の TypeScript・TSX を検査します。Web では React Hooks のルールも適用します。GraphQL の生成物とビルド出力は対象外です。警告が1件でもあると失敗します。型チェックは `npm run typecheck` で実行します。

## フロントエンド開発

API は 4080 番で起動します。[Vite](apps/web/vite.config.ts) は `/auth` と `/graphql` を API に転送します。`npm run dev` では API のポートを Vite に自動で渡します。ビルドした画面を試すときは開発サーバーを停止し、`npm run build` の後に `npm start`（API のみ）と `npm run preview` を別々のターミナルで実行します。どちらも `APP_ORIGIN` と同じホストとポート（既定値は `127.0.0.1:5173`）を使います。

別の静的ホストに配備する場合は `apps/web/dist/` を公開し、`/auth/*` と `/graphql` を API へ転送します。画面の直リンクには SPA 用に `index.html` を返す設定が必要です。

## GraphQL と TypeScript

画面ごとの `query.graphql` で取得項目を指定し、複数画面で使う請求書の項目は [InvoiceSummary.graphql](apps/web/src/features/invoices/components/InvoiceSummary.graphql) にまとめています。

| 操作 | GraphQL の定義 |
|---|---|
| 顧客別の請求書集計 | [顧客一覧](apps/web/src/features/customers/list/query.graphql)・[顧客詳細](apps/web/src/features/customers/detail/query.graphql) |
| 顧客の登録・更新・削除 | [CustomerEditor.graphql](apps/web/src/features/customers/components/CustomerEditor.graphql) |
| 請求書の登録・更新・削除、請求先候補の取得 | [InvoiceEditor.graphql](apps/web/src/features/invoices/components/InvoiceEditor.graphql) |
| 請求書の承認 | [approve.graphql](apps/web/src/features/invoices/detail/approve.graphql) |

Codegen が生成するのは [TypeScript の型と型付きドキュメント](apps/web/src/generated/) です。生成物は Git に含まれるため、初回起動時の再生成は不要です。画面のデータ取得には API と DB が必要です。[画面ごとの Hooks](apps/web/src/features/invoices/detail/hooks.ts) は手書きで、[useCrmQuery](apps/web/src/shared/queries.ts) が担当者の取得、キャッシュキーの組み立て、GraphQL のリクエストを担当します。

顧客・請求書の識別には PostgreSQL の主キーに対応する `rowId`（UUID）を使います。詳細画面の URL、一覧の行キー、更新・削除・承認で同じ値を使えます。

[SDK](https://github.com/felix-platform/felix/blob/v0.29.0/packages/sdk/index.ts) が PostGraphile の標準機能でマイグレーション済み DB からスキーマを書き出します。出力先は [felix.config.ts](apps/api/felix.config.ts) から見た `../web/schema.graphql` です。Codegen に API 起動やログインは不要です。

```sh
npm run codegen
npm run build
```

`npm run build` は型チェックと Vite ビルドを実行します。Web 用の公開 ID と発行元を先に設定してください。Felix Auth への接続や登録は行いません。型チェックのみなら `npm run typecheck`。操作を変更したときは `apps/web/src/generated/` も再生成して一緒にコミットします。

## 顧客と請求書

既存環境では `npm run migrate` 後にサーバーを再起動してください。佐藤の青葉商事の「2件 / 110,000円」を開くと、発行日・件名・金額が見えます。[請求書一覧](http://127.0.0.1:5173/invoices)では件名・請求先で検索できます。件名から詳細を開いて編集・削除できます。新規登録は一覧と顧客詳細の両方から可能です。金額は正の整数（円）です。請求書がある顧客の削除は外部キーで制限します。

[請求書定義](apps/api/src/db/schema/invoices.ts) の `customer_id` が [顧客](apps/api/src/db/schema/customers.ts) の `id` を参照します。顧客詳細では、PostGraphile が外部キーから生成した `invoicesByCustomerId` で明細を、[defineQuery で実装した集計](apps/api/src/resolvers/invoiceStats.ts) で合計と承認済みの内訳を取得します。次の例では `rowId` に顧客の UUID を渡します。集計結果は常に配列で、顧客を指定した場合は最大1件です。

```graphql
query CustomerInvoicesAndStats($rowId: UUID!) {
  customerByRowId(rowId: $rowId) {
    company
    invoicesByCustomerId {
      nodes {
        issuedOn
        title
        amount
        approvedAt
      }
    }
  }
  invoiceStats(input: { customerId: $rowId }) {
    invoiceCount
    approvedCount
    totalYen
    approvedYen
  }
}
```

請求書に担当者のコピーは持たせず、顧客の RLS で見える行に紐づく請求書だけを読み書きできます。

[請求書詳細](apps/web/src/features/invoices/detail/query.graphql)では GraphQL の `viewerCanUpdate`、`viewerCanDelete`、`viewerCanApprove` で編集・削除・承認ボタンを出し分けます。[definePermissions による請求書の権限定義](apps/api/src/db/schema/invoices.ts) を移行SQLの生成時と [GraphQL の取得SQLの組み立て時](https://github.com/felix-platform/felix/blob/v0.29.0/packages/engine/viewerPermissionsPlugin.ts) に使います。権限条件を変更したときは、DB への移行適用と API 再起動の両方が必要です。[表示と RLS の共通ルール](docs/development.md#操作ボタンの表示を変更する) を参照してください。

### 画面を追加するときの配置

- `apps/web/src/features/<機能名>/<画面名>/` に `page.tsx`、`query.graphql`、`hooks.ts` をまとめます。例は `customers/list/` と `customers/detail/` です。操作名と Fragment 名は全ファイルを通して一意にします。
- 複数画面で使う表示項目は、その表示を担当するコンポーネントの隣で Fragment にします。各画面は必要な項目のみ選択します。
- 取得処理は画面ごとの `hooks.ts`、登録・編集ダイアログと保存処理は各機能の `components/`、共通の通信設定と担当者コンテキストは `shared/` に置きます。
- ルートは `main.tsx` に追加します。GraphQL ファイルは Codegen が自動収集するため、ファイルごとの設定追加は不要です。

## 請求書の承認

ADMIN（例では佐藤）で請求書詳細を開き、「承認する」から内容を確認します。承認は取り消せないため、繰り返し試す場合は新規請求書で実行してください。MEMBER（例では伊藤）には承認権限がありません。両者とも他の担当者の請求書にはアクセスできません。

- 通常の CRUD と承認は同じ DB ロール `app_user` で実行します。[承認ポリシー](apps/api/src/db/migrations/0000_init.sql) は `npm run migrate` で適用します。
- [カスタムMutation](apps/api/src/resolvers/approveInvoice.ts) は `input` と `returns` に [Drizzle の列](apps/api/src/db/schema/invoices.ts) を直接指定します。更新対象は確認内容と一致する未承認の行です。
- [RLS](apps/api/src/db/schema/invoices.ts) は担当顧客の未承認分だけ更新を許可します。承認する場合は実行者が ADMIN で、承認者が実行者と一致し、承認日時が入っていることを検査します。承認後は請求書の更新・削除を拒否します。
- 通常の GraphQL 登録・更新からは [PostGraphile の列設定](apps/api/src/db/migrations/0000_init.sql) で承認列を除外しています。直接 SQL を実行できる場合は担当者設定を変更できるため、クライアントに DB 接続を渡さないでください。

[承認操作](apps/web/src/features/invoices/detail/approve.graphql) の戻り値は `ApproveInvoiceResult!` です。以前の Boolean 版を使うクライアントも、次のように取得したい項目を指定してください。

```graphql
mutation ApproveInvoice($input: ApproveInvoiceInput!) {
  approveInvoice(input: $input) {
    success
    invoiceId
    approvedBy
    approvedAt
  }
}
```

成功時は `success` が `true` になり、詳細画面に承認者 ID と承認日時（API では ISO 8601、画面では現地時刻）が表示されます。権限不足、確認後の内容変更、二重承認の場合は `success` が `false`、残りの3項目は `null` です。

### 承認後のPDFとメール下書き

別ターミナルで `npm run worker` を起動してから画面で承認します。承認と同じトランザクションで DBOS に処理を登録し、Worker が `apps/api/output/<請求書ID>/` に日本語の `invoice.pdf` と、それを添付した `draft.eml` を生成します。外部送信は行いません。生成物には顧客情報が含まれるため Git の対象外です。

承認成功はキュー登録までを示します。登録失敗時は承認も取り消されますが、登録後のファイル生成に失敗しても承認は維持されます。直接 SQL で承認した場合は起動しません。

## 請求書集計を試す

### 顧客別の集計を画面で見る

API と Web を起動し、[顧客一覧](http://127.0.0.1:5173/)を開きます。引数なしの `invoiceStats` が担当顧客ごとに全期間の請求書をまとめて集計します。最初のリクエストで顧客情報と集計結果を取得し、請求書欄を開いたときだけその顧客の明細を読み込みます。請求書のない顧客も「0件 / 0円」と表示します。

顧客名を選ぶと、`invoiceStats(input: { customerId: $rowId })` でその顧客に絞り、請求総額・未承認・承認済みの金額と件数を表示します。たとえば初期データの青葉商事は2件で110,000円です。初期設定費を承認すると、未承認は1件で22,000円、承認済みは1件で88,000円になります。画面の集計には Worker が不要です。

### 担当者別の日次集計をログで見る

初期化後、別ターミナルで `npm run worker` を起動します。通常の画面操作には不要です。Worker は毎日日本時間9時に担当者別に全期間の請求書を集計してログに出します。メール送信は行いません。

DBOS の実行履歴は業務データと同じ `DATABASE_URL` の DB 内の `dbos` スキーマに保存されます。接続 URL にはユーザー名を含めてください。
