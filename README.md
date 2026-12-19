# Felix Sample App

[Felix SDK](https://github.com/felix-platform/felix) を使った顧客管理のサンプルです。[API の依存定義](apps/api/package.json) で `@felix/sdk` の [v0.28.0](https://github.com/felix-platform/felix/releases/tag/v0.28.0) を固定しています。`npm ci` で CLI も入るため、SDK 本体のクローンや個別ビルドは不要です。

[開発手順｜請求書に備考を追加する](docs/steps.md) ・ [責務の早見表と処理の流れ](docs/development.md)

顧客と請求書を管理し、Felix IdP にログインして閲覧範囲や承認権限を確認できるデモです。PostGraphile v5 が PostgreSQL 17 のテーブルと外部キーから CRUD と関連フィールドを生成します。[顧客ごとの請求書集計](apps/api/src/resolvers/invoiceStats.ts) は `defineQuery` で実装しています。Drizzle で顧客と請求書を1回だけ `LEFT JOIN` し、顧客別・承認状態別に件数と金額を集計します。Resolver が顧客ごとに1件にまとめた結果を、一覧と詳細に表示します。請求書の承認は `defineMutation` で定義し、`ctx.db` と `ctx.enqueue()` で更新とキュー登録をまとめます。[設定](apps/api/felix.config.ts) の `graphql.resolvers` で `src/resolvers/**/*.ts` を自動登録し、`db.schema` で Drizzle Kit の読み込み元を指定します。移行 SQL の生成と適用も同じ `felix.config.ts` を使います。[共通プラグイン](https://github.com/felix-platform/felix/blob/v0.28.0/packages/engine/viewerPermissionsPlugin.ts) が [請求書テーブル](apps/api/src/db/schema/invoices.ts) に付けた `definePermissions` のルールを自動検出して `viewerCan...` フィールドを生成します。

**認証**　[Felix IdP](https://github.com/felix-platform/felix-idp) の OIDC 認可コードフローと PKCE を使います。[事前登録](#ユーザーの事前登録)した有効な CRM ユーザーだけがログインできます。

![顧客管理システムの構成図。Felix IdP 認証、CRM の JWT、RLS と DBOS](docs/architecture-email.png)

Worker は `IDP_ISSUER` を参照せず、`crm.users.id`、有効状態、紐づくロールで実行者を確認します。API のログインには引き続き `IDP_ISSUER` が必要です。

図中の Worker の名前はアプリ名 `crm` から `crm-worker` に決まります。Compose の `worker` が `apps/api/felix.config.ts` を通して起動します。DB 定義、権限、Workflow は `apps/api/src` にまとめています。

Hono は JWT を検証し、`users` と `roles` を照合します。PostGraphile の自動 CRUD と操作権限フィールド（`viewerCanXXX`）の対象は `customers` と `invoices` です。承認時は請求書の更新と `dbos` へのキュー登録を同じトランザクションで行い、コミット後に Worker がキューからジョブを取得します。

## ローカルで試す

[Docker Compose](compose.yaml) で Web、API、Worker、DB 移行ジョブ、PostgreSQL 17 を起動します。Docker Compose v2.24.4 以降と openssl を使います。Node.js と Nginx はイメージに含まれます。認証は別に用意した [Felix IdP](#felix-idp-の接続設定) に接続します。

1. リポジトリ直下で設定を作成します。既存の `.env` がある場合はそのまま使い、未設定の `RUNTIME_DB_PASSWORD` に `openssl rand -hex 20` の出力を追加してください。

```sh
if [ ! -e .env ]; then
  (
    set -e
    umask 077
    pw=$(openssl rand -hex 20)
    cat > .env <<EOF
POSTGRES_PASSWORD=$pw
DATABASE_URL=postgres://postgres:$pw@127.0.0.1:55432/crm_demo
RUNTIME_DB_PASSWORD=$(openssl rand -hex 20)
SESSION_SECRET=$(openssl rand -hex 32)
APP_ORIGIN=http://127.0.0.1:5173
IDP_ISSUER=http://127.0.0.1:9000
IDP_CLIENT_ID=
IDP_CLIENT_SECRET=
EOF
  )
fi
```

2. [IdP の接続設定](#felix-idp-の接続設定) に従い `.env` にクライアント情報を記入します。既存の DB は先に[旧版からの移行](#旧版からの移行)を確認してください。
3. 以下のコマンドで起動し、初回は管理者のメールアドレスを実際のログイン先に合わせて登録します。

```sh
docker compose up -d --build --wait
docker compose ps -a
docker compose run --rm migrate node node_modules/.bin/felix user create --email admin@example.com --role ADMIN
```

[画面を開く](http://127.0.0.1:5173/)。`migrate` が `Exited (0)` なら初期化は完了です。初期ロールと実行用の DB ログインを作り、API と Worker を開始します。デモデータが必要なときだけ `docker compose run --rm migrate npm run seed` を実行してください。

| サービス | 役割 |
| --- | --- |
| `web` | [Dockerfile](Dockerfile) で Vite が生成した静的ファイルを [Nginx](apps/web/nginx.conf) が配信。画面の直リンクには `index.html` を返す |
| `api` | Web とネットワークを共有し、`/auth` と `/graphql` のリクエストを `127.0.0.1:4080` で受け付ける |
| `migrate` | PostgreSQL の起動後に [DB 移行と初期化](apps/api/src/db/deploy.ts) を実行。API・Worker も同じバックエンドイメージを使う |
| `worker` | DBOS のキューとスケジュールを処理し、PDF と EML を `crm-output` に保存 |
| `db` | PostgreSQL 17 のデータを `crm-data` に保存。ホストの開発ツールからは `127.0.0.1:55432` で接続 |

Compose 内の DB 接続先は `db:5432` です。`POSTGRES_PASSWORD` は初回 DB 作成時の値を保ち、`RUNTIME_DB_PASSWORD` は英数字40文字の別の値を使います。API と Worker は `felix_runtime` で接続します。ログは `docker compose logs -f api worker`、帳票の取り出しは `mkdir -p apps/api/output && docker compose cp worker:/app/apps/api/output/. apps/api/output/` を使います。停止は `docker compose down` です。`-v` を付けると DB と帳票のボリュームも削除されます。

### Vite で画面を開発する場合

ホットリロードを使う場合は Node.js 22.20 以上を用意します。Compose 一式を停止してから `npm ci`、`docker compose up -d --wait db`、`npm run migrate`、必要に応じて `npm run seed` を実行します。ホスト側の `DATABASE_URL` を使い、別ターミナルで `npm start`、`npm run dev`、必要なら `npm run worker` を実行します。

## クラウドへのデプロイ

環境ごとに [Azure](infra/azure/README.md) または [AWS](infra/aws/README.md) を選びます。両方の構築は不要です。Web・API・Worker・移行ジョブはコンテナで動かし、PostgreSQL 17 は各クラウドのマネージド DB を使います。

### AWS

![Web と API は ECS on Fargate、DB は Amazon RDS for PostgreSQL](docs/aws-managed.png)

[AWS の構築手順](infra/aws/README.md)に沿って環境別に基盤を用意し、[Deploy to AWS](.github/workflows/aws.yml) から公開します。Web と API は同じタスク、Worker は専用のサービスです。ECS の移行タスクが成功した後にサービスを更新します。

### Azure

![Azure 上で Nginx が React を配信し、API・Worker・DB 移行ジョブが Azure Database for PostgreSQL に接続する構成](docs/azure-managed.png)

[staging と production の構築手順](infra/azure/README.md) を参照してください。Felix の共通 Terraform モジュールで環境別に基盤を用意します。Azure の DB は Azure Database for PostgreSQL Flexible Server（PostgreSQL 17）を使います。[手動実行用の GitHub Actions](.github/workflows/azure.yml) から Felix の共通ワークフローを呼び出して公開します。初期化ではロールだけを登録し、デモデータは投入しません。

## Felix IdP の接続設定

1. IdP に CRM 専用のクライアントを登録し、コールバック URL を `<APP_ORIGIN>/auth/callback` に設定します。環境管理型の issuer は `https://<ホスト>/user_management/<環境のClient ID>` です。
2. 上の初期化で作成したルートの `.env` に [設定例](.env.example) の `APP_ORIGIN`、`IDP_ISSUER`、`IDP_CLIENT_ID`、`IDP_CLIENT_SECRET` を設定します。後者2つはアプリの認証情報です。秘密値はブラウザに渡しません。ステージングでは HTTPS を使い、ローカル IdP でのみ開発用ループバック HTTP を使います。
3. `SESSION_SECRET` が未設定なら `openssl rand -hex 32` の出力を設定します。環境別に生成し、同じ環境の全 API で共有してください。変更時は全員の再ログインが必要です。
4. IdP で対象クライアントの利用者を確認します。社内限定なら対象組織と `members` を指定します。CRM への事前登録は独立して実行できます。

ローカル IdP が `http://127.0.0.1:9000` で動く場合、[Compose 専用の転送設定](apps/web/nginx.idp.conf) で API からホストの `host.docker.internal:9000` に接続します。ホスト側では Docker からそのポートに接続できるようにします。この設定は Azure・AWS 用の Web イメージには含めません。

### ユーザーの事前登録

CRM と IdP の登録順は自由です。`felix user create` には `crm.roles` に登録済みのロールを指定します。Compose は起動時にロールを用意します。ホスト開発で新規 DB を作る場合は先に `npm run migrate`、`npm run seed` の順で実行してください。

ホストから最初の管理者を登録する場合は次のコマンドを使います。DB への書き込み権限を持つ運用者がリポジトリ直下で実行してください。必要な接続設定は `DATABASE_URL` だけです。API と Worker は停止したままで構いません。

```sh
npx felix user create --email admin@example.com --role ADMIN
npx felix user create --email ito@example.com --name "伊藤" --role MEMBER
```

[登録 CLI](https://github.com/felix-platform/felix/blob/v0.28.0/packages/sdk/createUser.ts) はメールを小文字にそろえて `crm.users` に保存します。IdP への問い合わせやアカウント作成は行いません。既存のメールを再指定してもロールは変更されません。

[設定](apps/api/felix.config.ts) の `auth.userProfile.usernameField: "email"` に従い、ログイン時に署名検証済みの ID トークンの `email` を `crm.users.email` と照合します。

- `email_verified: true` があり、有効な利用者とロールが一意に決まった場合にログインできます。未登録や無効の場合は拒否し、自動登録はしません。
- [Felix IdP](https://github.com/felix-platform/felix-idp#接続アプリのメール照合) でメール未確認のパスワード利用者は、メールコードなどで本人確認を済ませてください。外部認証でも確認済みメールが必要です。
- 同じメールを使う別のアカウントも同じ CRM ユーザーに対応します。メールを他の人へ再割り当てする前に、旧ユーザーを無効化し、アドレスの紐づけを見直してください。

新規ユーザーの顧客一覧は空です。`customers.owner` は `users.id` を参照します。`npm run seed` で作る `sato` と `ito` は無効な仮ユーザーです。[デモ顧客の割り当て](docs/development.md#デモ顧客の割り当て)を参照してください。

### HTTPS の IdP をローカル開発で使う場合

IdP に `https://127.0.0.1:5173/auth/callback` を登録し、`APP_ORIGIN=https://127.0.0.1:5173` を設定します。Vite はルートの `.local-tls/cert.pem` と `.local-tls/key.pem` があれば HTTPS を使います。開発用に信頼された証明書を配置してください。自己署名証明書ではブラウザに警告が表示されます。秘密鍵と `.env` はコミットしないでください。

Compose で HTTPS を使う場合も同じ2ファイルを配置します。`APP_ORIGIN=https://127.0.0.1:5173` にして、以下の設定で [HTTPS 用の上書き](compose.https.yaml) を読み込みます。秘密鍵を読める一般ユーザーで実行してください。

```sh
export COMPOSE_FILE=compose.yaml:compose.https.yaml
export LOCAL_UID=$(id -u) LOCAL_GID=$(id -g)
docker compose up -d --build --wait
```

ステージングでは TLS 証明書の検証が必要です。シェルで `NODE_TLS_REJECT_UNAUTHORIZED=0` が設定済みの場合は、`NODE_TLS_REJECT_UNAUTHORIZED=1 npm start` で起動します。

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

ホスト開発では、既存のチェックアウトを更新した場合も `npm ci` でワークスペースをリンクしてください。Compose ではイメージのビルド中に実行します。旧版から更新する場合は、移行前に[既存DBの扱い](#初期化と既存dbの扱い)を確認してください。

### Felix 本体で管理するコード

| 場所 | 役割 |
|---|---|
| [Worker](https://github.com/felix-platform/felix/blob/v0.28.0/packages/sdk/worker.ts) | `defineWorkflow` と `defineSchedule` による定期実行と請求書集計 |
| [packages/engine](https://github.com/felix-platform/felix/tree/v0.28.0/packages/engine) | Hono の起動、PostGraphile の初期化、RLS 用の設定、操作権限フィールド、スキーマ出力 |
| [packages/sdk](https://github.com/felix-platform/felix/tree/v0.28.0/packages/sdk) | [felix.config.ts](apps/api/felix.config.ts) を読み、[CLI](https://github.com/felix-platform/felix/blob/v0.28.0/packages/sdk/cli.ts) から API・Worker 起動、DB 移行、型生成を実行。Resolver に Drizzle を提供 |
| [packages/auth](https://github.com/felix-platform/felix/tree/v0.28.0/packages/auth) | Felix IdP 連携、JWT、Cookie、Hono の認証ミドルウェア |

## Felix CLI

`npm ci` 後、ルートから `npm exec -- felix --help` でコマンド一覧を確認できます。CLI はルートの `.env` を読み込みます。既存の環境変数が優先されます。

| npm | CLI（リポジトリのルートで実行） |
|---|---|
| `npm start` | `npm exec -- felix start` |
| `npm run worker` | `npm exec -- felix worker` |
| `npm run generate` | `npm exec -- felix generate` |
| `npm run migrate` | `npm exec -- felix migrate` |
| `npm run codegen` | `npm exec -- felix codegen` |
| [ユーザーの事前登録](#ユーザーの事前登録) | `npm exec -- felix user create --email admin@example.com --role ADMIN` |

スキーマだけ出力する場合は `npm exec -- felix export-schema` を使います。設定の明示例は `npm exec -- felix generate --config apps/api/felix.config.ts --name add_memo` です。

## 初期化と既存DBの扱い

新規 DB は Compose の `migrate` サービス、またはホストの `npm run migrate` で [0000_init.sql](apps/api/src/db/migrations/0000_init.sql) を適用し、テーブル、RLS、アプリが使う DB ロール `app_user` とその権限を作成します。

`npm run seed` で [masters.ts](apps/api/src/db/seeds/masters.ts) が `crm.roles` に `ADMIN` と `MEMBER` を登録します。既存のロールは変更しません。続いて同じトランザクションで [demo.ts](apps/api/src/db/seeds/demo.ts) を呼び出し、顧客が 0 件の場合だけデモデータを投入します。

Compose・Azure・AWS の移行処理が投入するのは初期ロールだけです。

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
4. 現行版に戻って `npm ci` と `npm run migrate` を実行し、[IdP の設定](#felix-idp-の接続設定)を確認して API と Worker を起動します。メール照合への切り替え後は再ログインが必要です。

## 実装

[デフォルト権限](apps/api/src/db/migrations/0000_init.sql) の適用後、同じマイグレーションロールが `crm` に作る新規テーブルには `app_user` の CRUD 権限が自動で付きます。RLS はテーブルごとに定義してください。既存の請求書の列権限は維持します。

既存DBでも API 更新前に `npm run migrate` を実行してください。Drizzle の適用後に [dbos.ts](https://github.com/felix-platform/felix/blob/v0.28.0/packages/sdk/dbos.ts) が DBOS の管理テーブルを準備し、承認時のキュー登録に必要な列権限を `app_user` に付与します。

- [felix.config.ts](apps/api/felix.config.ts) で `export const db = pgSchema("crm")` と名前空間を定義します。[apps/api/src/db/schema/](apps/api/src/db/schema/) では `db.table(...)` と行単位のポリシーを同じファイルに書きます。変更時は `npm run generate` で SQL を生成し、レビューしてから `npm run migrate` で適用します。[初期SQL](apps/api/src/db/migrations/0000_init.sql) に DB ロール `app_user` の作成・権限付与・PostGraphile の列設定を含めています。初回は専用の空の PostgreSQL 環境を使ってください。
- [共通サーバー](https://github.com/felix-platform/felix/blob/v0.28.0/packages/engine/httpServer.ts) で Origin とセッションを検証し、[felix.config.ts](apps/api/felix.config.ts) の `graphql.expose` で `crm` 内の `customers` と `invoices` だけを自動 CRUD の対象にします。新しいテーブルは [公開リストに追加](docs/steps.md#新しいテーブルを追加する) するまで対象外です。`graphql.dbRole` は `app_user`、`app.owner` は登録したユーザー ID、`app.user_role` は `ADMIN` または `MEMBER` です。
- [React 画面](apps/web/src/features) は Tailwind CSS と TanStack Router を使用。会社名から顧客詳細（`/customers/$id`）を開けます。
- [TanStack Query](apps/web/src/shared/queries.ts) は担当者別に GraphQL の取得結果をキャッシュします。変更時は `["crm", owner]` で始まるキーをまとめて無効化し、表示中のデータを再取得します。

## コードの整形と検査

ルートで `npm run format` を実行すると、Prettier が `apps/` 配下の TypeScript、TSX、GraphQL、CSS、JSON などを一括整形します。書き換えずに確認する場合は `npm run format:check` を使います。[共通設定](.prettierrc.json) と [除外設定](.prettierignore) を使用し、GraphQL の生成物、DB 移行履歴、ビルド出力は整形しません。

ルートで `npm run lint` を実行すると、[共通設定](eslint.config.ts) で `apps/web`、`apps/api` の TypeScript・TSX を検査します。Web では React Hooks のルールも適用します。GraphQL の生成物とビルド出力は対象外です。警告が1件でもあると失敗します。型チェックは `npm run typecheck` で実行します。

## フロントエンド開発

API は 4080 番で起動します。[Vite](apps/web/vite.config.ts) は `/auth` と `/graphql` を API に転送します。ポートを変更する場合は Vite の環境変数 `API_PORT` を API の `PORT` に合わせてください。プレビュー時も公開 URL とコールバックを一致させます。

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

[SDK](https://github.com/felix-platform/felix/blob/v0.28.0/packages/sdk/index.ts) が PostGraphile の標準機能でマイグレーション済み DB からスキーマを書き出します。出力先は [felix.config.ts](apps/api/felix.config.ts) から見た `../web/schema.graphql` です。Codegen に API 起動やログインは不要です。

```sh
npm run codegen
npm run build
```

`npm run build` は型チェックと Vite ビルドを実行します。型チェックのみなら `npm run typecheck`。操作を変更したときは `apps/web/src/generated/` も再生成して一緒にコミットします。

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

[請求書詳細](apps/web/src/features/invoices/detail/query.graphql)では GraphQL の `viewerCanUpdate`、`viewerCanDelete`、`viewerCanApprove` で編集・削除・承認ボタンを出し分けます。[definePermissions による請求書の権限定義](apps/api/src/db/schema/invoices.ts) を移行SQLの生成時と [GraphQL の取得SQLの組み立て時](https://github.com/felix-platform/felix/blob/v0.28.0/packages/engine/viewerPermissionsPlugin.ts) に使います。権限条件を変更したときは、DB への移行適用と API 再起動の両方が必要です。[表示と RLS の共通ルール](docs/development.md#操作ボタンの表示を変更する) を参照してください。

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

Compose では Worker も起動済みです。ホスト開発では別ターミナルで `npm run worker` を起動してから画面で承認します。承認と同じトランザクションで DBOS に処理を登録し、Worker が `apps/api/output/<請求書ID>/` に日本語の `invoice.pdf` と、それを添付した `draft.eml` を生成します。外部送信は行いません。生成物には顧客情報が含まれるため Git の対象外です。

承認成功はキュー登録までを示します。登録失敗時は承認も取り消されますが、登録後のファイル生成に失敗しても承認は維持されます。直接 SQL で承認した場合は起動しません。

## 請求書集計を試す

### 顧客別の集計を画面で見る

API と Web を起動し、[顧客一覧](http://127.0.0.1:5173/)を開きます。引数なしの `invoiceStats` が担当顧客ごとに全期間の請求書をまとめて集計します。最初のリクエストで顧客情報と集計結果を取得し、請求書欄を開いたときだけその顧客の明細を読み込みます。請求書のない顧客も「0件 / 0円」と表示します。

顧客名を選ぶと、`invoiceStats(input: { customerId: $rowId })` でその顧客に絞り、請求総額・未承認・承認済みの金額と件数を表示します。たとえば初期データの青葉商事は2件で110,000円です。初期設定費を承認すると、未承認は1件で22,000円、承認済みは1件で88,000円になります。画面の集計には Worker が不要です。

### 担当者別の日次集計をログで見る

Compose では `docker compose logs -f worker` で確認します。ホスト開発では別ターミナルで `npm run worker` を起動します。通常の画面操作には不要です。Worker は毎日日本時間9時に担当者別に全期間の請求書を集計してログに出します。メール送信は行いません。

DBOS の実行履歴は業務データと同じ `DATABASE_URL` の DB 内の `dbos` スキーマに保存されます。接続 URL にはユーザー名を含めてください。
