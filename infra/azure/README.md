# Azure に公開する

最初に基盤を Terraform で作る。以降のアプリ更新は GitHub Actions の **Deploy to Azure** から実行する。push や PR からは公開されない。以下はリポジトリ直下から Bash で実行する。

![Web と API は同じ Container App に配置し、API・Worker・移行ジョブからマネージド DB に接続する](../../docs/azure-managed.png)

## 実行環境

[Dockerfile](../../Dockerfile) の `web` ターゲットは React をビルドし、非 root の Nginx で配信する。`backend` は API、Worker、移行ジョブが共有し、起動コマンドで役割を切り替える。DB は **Azure Database for PostgreSQL Flexible Server** を使う。ローカル用の PostgreSQL コンテナは Azure には配備しない。

| 項目 | [staging](staging/main.tf) | [production](production/main.tf) |
| --- | --- | --- |
| リソースグループ | `rg-crm-staging` | `rg-crm-production` |
| VNet | `10.40.0.0/16` | `10.41.0.0/16` |
| PostgreSQL 17 | B1ms、バックアップ7日 | D2s v3、バックアップ35日 |
| Web と API の最小レプリカ数 | 0 | 1 |
| DBOS Worker | 1 | 1 |

DB、ACR、Key Vault、Azure Files、マネージド ID、ログ、state を環境別に作る。サブスクリプションは別々にできる。イメージ昇格は同じ Microsoft Entra テナント内を想定している。

## アプリ側と Felix 側の分担

このリポジトリで環境ごとの設定、CRM 固有の DB 移行コマンド、[Dockerfile](../../Dockerfile) と[手動起動用の azure.yml](../../.github/workflows/azure.yml) を管理する。[Felix](https://github.com/felix-platform/felix) で共通の Terraform モジュールと公開ワークフローを管理する。更新時は下記4つの `main.tf` の `ref` と `azure.yml` の `uses` を同じコミットに揃える。

| 適用順 | このリポジトリの設定 | Felix のモジュール |
| --- | --- | --- |
| 1. 基盤 | [staging](staging/main.tf) または [production](production/main.tf) | `infra/azure` |
| 2. DB 移行ジョブ | [migration](migration/main.tf) | `infra/azure/modules/container-app-job` |
| 3. 移行成功後のアプリ更新 | [apps](apps/main.tf) | `infra/azure/modules/container-apps` |

両環境のリージョンと staging の PostgreSQL は Felix の既定値を使う。production の PostgreSQL は `GP_Standard_D2s_v3` を指定する。請求書の PDF 生成と定期集計に Worker を使うため、両環境で `worker_enabled` は既定の `true` のままにする。

### CRM 専用のリソースを追加する場合

例として、本番だけで使う Blob Storage は [production](production) に `storage.tf` を追加し、基盤のリソースグループ名とリージョンを `module.azure.deployment.group` と `module.azure.deployment.location` から取得する。両環境で使う場合はこのリポジトリの `infra/azure/modules/` に切り出して各環境から呼ぶ。API から使う場合は接続先の設定とマネージド ID の権限も用意する。

基盤の変更は次の手順で対象環境に適用する。共通の公開ワークフローが Terraform を実行するのは `migration` と `apps` だけ。基盤の `deployment` 出力が変わったら、手順3の `AZURE_DEPLOYMENT` も更新する。

## 1. 環境別に基盤を作る

Terraform 1.11 以上、Azure CLI、GitHub CLI、jq が必要。例では Japan East を使う。既存のネットワーク、リージョンの SKU とクォータ、可用性と費用を確認する。ステージングも DB や Worker の利用料がかかる。本番の DB は初期設定では単一サーバーで、ゾーン冗長構成は有効にしていない。

環境ごとに次を実施する。

1. [Azure Blob のバックエンド](https://developer.hashicorp.com/terraform/language/backend/azurerm) 用に専用のストレージアカウントを準備する。非公開コンテナ `felix-infra-<環境名>` と `felix-release-<環境名>` を作り、バージョン管理と削除保護を設定する。基盤用の state には DB パスワードも含まれる。基盤作成者だけに基盤コンテナの Storage Blob Data Contributor を付与する。
2. 同じ基盤作成者で `az login` する。対象サブスクリプションでリソースグループ・各リソースとロール割り当てを作成できる権限が必要。Microsoft.App、Microsoft.OperationalInsights、Microsoft.DBforPostgreSQL、Microsoft.ContainerRegistry、Microsoft.Network、Microsoft.Storage、Microsoft.KeyVault、Microsoft.ManagedIdentity が登録済みか確認する。
3. `ENV`、`ARM_SUBSCRIPTION_ID`、`TF_STATE_STORAGE` をその環境の値にして実行する。本番は `ENV=production` に変更し、本番用の保存先を指定する。

```bash
ENV=staging
export ARM_SUBSCRIPTION_ID='<subscription-id>'
export TF_VAR_felix_idp_issuer='https://auth-staging.example.com'
TF_STATE_STORAGE='<state-storage-account>'
az account set --subscription "$ARM_SUBSCRIPTION_ID"
az account show --query '[name,id,tenantId]' -o table
DIR="infra/azure/$ENV"
terraform -chdir="$DIR" init -backend-config="storage_account_name=$TF_STATE_STORAGE"
terraform -chdir="$DIR" apply
terraform -chdir="$DIR" output -raw callback_url
```

初回に Key Vault の権限反映待ちで 403 が出た場合は、対象の権限と実行者を確認してから同じ構成で再度 apply する。PostgreSQL は VNet 内でのみ接続できる。接続には `sslmode=verify-full` を使い、ストレージは 32 GiB から自動拡張する。基盤を変更した場合は手順3の GitHub 変数にも変更を反映する。

## 2. Felix Auth に接続する

ステージングと本番で異なる [Felix Auth の発行元](https://github.com/felix-platform/felix/tree/ae982200db9ec849d648074f6ddfb7ef49da967a/infra/auth#公開クライアントを手動で登録する)を使う。`TF_VAR_felix_idp_issuer` は同じ環境の認証サーバーの HTTPS オリジンを指定する。末尾に `/` は付けない。対象環境の管理者が次の手順でアプリを登録する。

1. 対象環境の Felix Auth の「アプリケーションを作成」で「Felix SDK（公開クライアント）」を選ぶ。
2. アプリケーション名（例 `crm`）と `terraform -chdir="$DIR" output -raw callback_url` で確認した URL を入力し、「作成」を押す。
3. 発行された公開 ID を GitHub Environment（`staging`、`production`）の **Variables** に `FELIX_IDP_CLIENT_ID` として保存する。ステージングと本番で別々の ID を使う。

配備ジョブは公開 ID と発行元を確認し、Web のビルド引数 `VITE_FELIX_IDP_CLIENT_ID` と `VITE_FELIX_IDP_ISSUER` に渡す。GitHub に Web 専用の変数を追加する必要はない。値を変更したら再配備して Web を再ビルドする。Felix Auth への登録や更新は行わない。

API は `FELIX_IDP_ISSUER`、`FELIX_IDP_CLIENT_ID`、`APP_ORIGIN`、`DATABASE_URL` を受け取る。Web の [Nginx](../../apps/web/nginx.conf) が 8080 番で静的ファイルを配信し、同一オリジンの `/auth` と `/graphql` 配下を `127.0.0.1:4080` の API に転送する。準備完了の確認に `/auth/health` を使う。

## 3. GitHub Environments を設定する

`felix-platform/felix-sample-app` の Settings → Environments に `staging` と `production` を作成する。どちらもデプロイ元を `main` に限定し、本番には **Required reviewers** を設定する。承認ゲートはリポジトリ設定で有効になる。Actions の許可リストを使う場合は、Felix の[再利用可能なワークフロー](https://docs.github.com/en/actions/how-tos/reuse-automations/reuse-workflows)と利用するアクションを許可する。

[GitHub Actions の OIDC](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-azure) 用に環境別の ID を作成する。issuer は `https://token.actions.githubusercontent.com`、audience は `api://AzureADTokenExchange`。subject は以下のうち対応する1つだけを登録する。このリポジトリでは [GitHub の不変 ID を含む subject](https://docs.github.com/en/actions/reference/security/oidc) を使う。別のリポジトリでは [識別子の確認手順](../aws/README.md#github-の-oidc-識別子)で形式と ID を確認し、置き換える。

```text
repo:felix-platform@370527869/felix-sample-app@1501442553:environment:staging
repo:felix-platform@370527869/felix-sample-app@1501442553:environment:production
```

| 公開用 ID のスコープ | ロールの例 |
| --- | --- |
| 自環境のリソースグループ | Reader、Container Apps Contributor、Container Apps Jobs Contributor |
| 自環境の API・Worker・移行ジョブ用 ID | Managed Identity Operator |
| 自環境の `felix-release-<環境名>` コンテナ | Storage Blob Data Contributor |
| 各環境の ACR | 自環境の公開用 ID に [AcrPush](https://learn.microsoft.com/en-us/azure/container-registry/container-registry-rbac-built-in-roles-overview)（本番も Web をビルドしてプッシュする） |
| [イメージの昇格](https://learn.microsoft.com/en-us/azure/container-registry/container-registry-import-images) | production の ID に両 ACR の Container Registry Data Importer and Data Reader |

公開用 ID は DB 移行ジョブを開始・変更できるため、信頼できるブランチだけに限定する。基盤の state や Key Vault の秘密値を読み取る権限は付与しない。

次の値は各 GitHub Environment の **Variables** に保存する。シークレットの値は含めない。`AZURE_DEPLOYMENT` は環境名や URL、Azure のリソース ID を含む。

```bash
REPO=felix-platform/felix-sample-app
# 画面で設定済みなら次の1行は省略。対話入力で Felix Auth の公開 ID を貼り付ける。
gh variable set FELIX_IDP_CLIENT_ID --repo "$REPO" --env "$ENV"
CLIENT_ID='<Azure へのデプロイ用 ID の client ID>'
gh variable set AZURE_CLIENT_ID --repo "$REPO" --env "$ENV" --body "$CLIENT_ID"
gh variable set AZURE_TENANT_ID --repo "$REPO" --env "$ENV" --body "$(az account show --query tenantId -o tsv)"
gh variable set AZURE_SUBSCRIPTION_ID --repo "$REPO" --env "$ENV" --body "$ARM_SUBSCRIPTION_ID"
gh variable set TF_STATE_STORAGE --repo "$REPO" --env "$ENV" --body "$TF_STATE_STORAGE"
terraform -chdir="$DIR" output -json deployment | jq -ce . |
  gh variable set AZURE_DEPLOYMENT --repo "$REPO" --env "$ENV"
```

production に限り、コピー元として staging の ACR のリソース ID も保存する。以下は **staging の基盤作成者** が実行する。

```bash
terraform -chdir=infra/azure/staging output -json deployment | jq -er .registry_id |
  gh variable set STAGING_REGISTRY_ID --repo "$REPO" --env production
```

## 4. 公開する

![本番は staging のバックエンドをコピーし、Web を本番用にビルドする](../../docs/azure-deployment-felix-auth.png)

`main` 反映後、Actions → [Deploy to Azure](../../.github/workflows/azure.yml) → Run workflow で対象を選択する。呼び出し元は Felix の共通ワークフローに `application: crm` と選択した `target` を渡す。承認と OIDC はこのリポジトリの環境設定を使う。

- **staging** は Web とバックエンドをビルドし、staging の ACR に登録する。
- **production** は同じ実行内で staging を先に公開する。staging 成功後に本番の承認を経てバックエンドをダイジェスト指定で本番 ACR にコピーする。Web は同じコミットから本番の公開 ID と発行元でビルドし、本番 ACR にプッシュする。各イメージのダイジェストを照合し、不一致なら停止する。承認前に staging で手動の業務確認もできる。

Felix の `infra/azure/scripts/release.sh` は [移行ジョブ](migration/main.tf) を更新し、その実行 ID の成功を待ってから [アプリ](apps/main.tf) を更新する。ジョブは `felix migrate`、マスター登録、実行用 DB ログインの権限設定を行う。`npm run seed` やデモデータの投入は行わない。Worker は請求書 PDF と下書き EML を Azure Files に保存する。メールは送信しない。

公開後は Web・API・Worker の最新リビジョンとイメージ、Worker の稼働レプリカを確認する。

移行が失敗した場合はアプリ更新に進まない。DB とアプリ全体の自動ロールバックは行わないため、旧版と互換性のある DB 変更を先行させ、列の削除などを後続リリースに分ける。Terraform のリソース削除や置換が必要な変更は通常の公開処理で停止する。

## 5. 最初の管理者を事前登録する

初回公開だけでは CRM ユーザーは存在しない。Felix Auth でメール確認済みの本人のアドレスを、対象環境の移行ジョブから `felix user create` で登録する。[ジョブの実行時オーバーライド](https://learn.microsoft.com/ja-jp/azure/container-apps/jobs) はこの1回だけに適用される。ジョブの管理権限がある運用担当者が対象のサブスクリプションを確認して実行する。

```bash
GROUP="rg-crm-$ENV"
JOB="crm-$ENV-migrate"
read -r -p '管理者の確認済みメールアドレス: ' EMAIL
(
  set -euo pipefail
  file=$(mktemp)
  trap 'rm -f "$file"' EXIT
  az containerapp job show -g "$GROUP" -n "$JOB" --query properties.template -o json |
    jq --arg email "$EMAIL" '.containers[0].command = ["node","node_modules/.bin/felix","user","create","--email",$email,"--role","ADMIN"] | .containers[0].args = []' > "$file"
  az containerapp job start -g "$GROUP" -n "$JOB" --yaml "$file" --query name -o tsv
)
```

Azure ポータルのジョブ履歴で表示された実行 ID の成功を確認する。ログインと顧客登録、請求書の承認、Azure Files の出力を確認する。すでに存在するユーザーを上書きする処理はない。
