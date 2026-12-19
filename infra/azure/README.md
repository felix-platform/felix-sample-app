# Azure に公開する

最初に基盤を Terraform で作る。以降のアプリ更新は GitHub Actions の **Deploy to Azure** から実行する。push や PR からは公開されない。以下はリポジトリ直下から Bash で実行する。

![Web と API は同一 Container App、Worker と移行ジョブは別のコンテナ、PostgreSQL はプライベート VM の Docker で動く](../../docs/azure-containers.png)

## 実行環境

[Dockerfile](../../Dockerfile) の `web` ターゲットは React をビルドし、非 root の Nginx で配信する。`backend` は API、Worker、移行ジョブが共有し、起動コマンドで役割を切り替える。PostgreSQL は基盤構築時に Docker で起動する。

| 項目 | [staging](staging/main.tf) | [production](production/main.tf) |
| --- | --- | --- |
| リソースグループ | `rg-crm-staging` | `rg-crm-production` |
| VNet | `10.40.0.0/16` | `10.41.0.0/16` |
| PostgreSQL 17 の Docker ホスト | Standard_B2s | Standard_D2s_v5 |
| DB データディスク | 32 GiB | 128 GiB |
| Azure Backup | 毎日、7日保持 | 毎日、35日保持 |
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

両環境のリージョンと staging の DB 用 VM・ディスクは Felix の既定値を使う。production は [main.tf](production/main.tf) で VM サイズとディスク容量を指定する。請求書の PDF 生成と定期集計に Worker を使うため、両環境で `worker_enabled` は既定の `true` のままにする。

### CRM 専用のリソースを追加する場合

例として、本番だけで使う Blob Storage は [production](production) に `storage.tf` を追加し、基盤のリソースグループ名とリージョンを `module.azure.deployment.group` と `module.azure.deployment.location` から取得する。両環境で使う場合はこのリポジトリの `infra/azure/modules/` に切り出して各環境から呼ぶ。API から使う場合は接続先の設定とマネージド ID の権限も用意する。

基盤の変更は次の手順で対象環境に適用する。共通の公開ワークフローが Terraform を実行するのは `migration` と `apps` だけ。基盤の `deployment` 出力が変わったら、手順3の `AZURE_DEPLOYMENT` も更新する。

## 1. 環境別に基盤を作る

Terraform 1.11 以上、Azure CLI、GitHub CLI、jq が必要。例では Japan East を使う。既存のネットワーク、リージョンの SKU とクォータ、可用性と費用を確認する。staging も VM、ディスク、Azure Backup、NAT Gateway、送信用 IP、Worker の利用料がかかる。各環境の DB は単一 VM で、自動フェイルオーバーと任意時点への復元は含まない。

環境ごとに次を実施する。

1. [Azure Blob のバックエンド](https://developer.hashicorp.com/terraform/language/backend/azurerm) 用に専用のストレージアカウントを準備する。非公開コンテナ `felix-infra-<環境名>` と `felix-release-<環境名>` を作り、バージョン管理と削除保護を設定する。基盤用の state には DB パスワード、TLS と VM 管理用の秘密鍵も含まれる。基盤作成者だけに基盤コンテナの Storage Blob Data Contributor を付与する。
2. 同じ基盤作成者で `az login` する。対象サブスクリプションでリソースグループ・各リソースとロール割り当てを作成できる権限が必要。Microsoft.App、Microsoft.OperationalInsights、Microsoft.Compute、Microsoft.RecoveryServices、Microsoft.ContainerRegistry、Microsoft.Network、Microsoft.Storage、Microsoft.KeyVault、Microsoft.ManagedIdentity が登録済みか確認する。
3. `ENV`、`ARM_SUBSCRIPTION_ID`、`TF_STATE_STORAGE` をその環境の値にして実行する。本番は `ENV=production` に変更し、本番用の保存先を指定する。

```bash
ENV=staging
export ARM_SUBSCRIPTION_ID='<subscription-id>'
TF_STATE_STORAGE='<state-storage-account>'
az account set --subscription "$ARM_SUBSCRIPTION_ID"
az account show --query '[name,id,tenantId]' -o table
DIR="infra/azure/$ENV"
terraform -chdir="$DIR" init -backend-config="storage_account_name=$TF_STATE_STORAGE"
terraform -chdir="$DIR" apply
terraform -chdir="$DIR" output -raw callback_url
```

初回に Key Vault の権限反映待ちで 403 が出た場合は、対象の権限と実行者を確認してから同じ構成で再度 apply する。PostgreSQL は VNet 内でのみ接続できる。基盤を変更した場合は手順3の GitHub 変数にも変更を反映する。

### DB の保守

- DB 用 VM には公開 IP を付けない。アプリ用サブネットからの 5432 番だけを許可し、API、Worker、移行ジョブは Key Vault から受け取った CA 証明書で接続先を検証する。VM の送信には NAT Gateway を使う。
- PostgreSQL のデータは VM の OS から独立したマネージドディスクに置く。コンテナの更新ではデータを引き継ぐ。VM とディスクを毎日 03:00 JST に Azure Backup で保護する。利用開始時に復旧ポイントを確認し、本番利用前に隔離した環境へ復元してデータを確認する。
- DB イメージのダイジェストは Felix の `infra/azure/modules/postgresql/main.tf` にある。DB 更新は基盤の作業として staging から行う。月1回を目安に基盤の Terraform plan を確認し、年1回のサーバー証明書の期限に備える。残り60日以内で再発行される。DB コンテナ再起動のため保守時間に適用する。
- 新規環境向けの構成。既存のマネージド DB がある場合は別環境で移行・復元を先に行い、既存データの削除を含む変更は適用しない。

## 2. Felix IdP と接続する

[Felix IdP](https://github.com/felix-platform/felix-idp) で環境ごとに OIDC クライアントを用意する。前の手順で出力した HTTPS のコールバック URL を登録する。次の3件を `terraform -chdir="$DIR" output -raw vault_name` が示すアプリ用 Key Vault に登録する。秘密値は Azure ポータルや秘密管理ツールで設定する。

| 名前 | 設定値 |
| --- | --- |
| `idp-issuer` | 環境ごとの HTTPS issuer |
| `idp-client-id` | 対象クライアントの ID |
| `idp-client-secret` | 対象クライアントのシークレット |

`APP_ORIGIN`、`SESSION_SECRET`、`DATABASE_URL` は基盤側から渡す。Web コンテナの [Nginx](../../apps/web/nginx.conf) が 8080 番で静的ファイルを配信し、同一オリジンの `/auth` と `/graphql` 配下を `127.0.0.1:4080` の API に転送する。Worker には IdP の認証情報を渡さない。

## 3. GitHub Environments を設定する

`felix-platform/felix-sample-app` の Settings → Environments に `staging` と `production` を作成する。どちらもデプロイ元を `main` に限定し、本番には **Required reviewers** を設定する。承認ゲートはリポジトリ設定で有効になる。Actions の許可リストを使う場合は、Felix の[再利用可能なワークフロー](https://docs.github.com/en/actions/how-tos/reuse-automations/reuse-workflows)と利用するアクションを許可する。

[GitHub Actions の OIDC](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-azure) 用に環境別の ID を作成する。issuer は `https://token.actions.githubusercontent.com`、audience は `api://AzureADTokenExchange`。subject は以下のうち対応する1つだけを登録する。

```text
repo:felix-platform/felix-sample-app:environment:staging
repo:felix-platform/felix-sample-app:environment:production
```

| 公開用 ID のスコープ | ロールの例 |
| --- | --- |
| 自環境のリソースグループ | Reader、Container Apps Contributor、Container Apps Jobs Contributor |
| 自環境の API・Worker・移行ジョブ用 ID | Managed Identity Operator |
| 自環境の `felix-release-<環境名>` コンテナ | Storage Blob Data Contributor |
| staging の ACR | staging の ID に AcrPush |
| [イメージの昇格](https://learn.microsoft.com/en-us/azure/container-registry/container-registry-import-images) | production の ID に両 ACR の Container Registry Data Importer and Data Reader。コピー先のダイジェスト照合用に production ACR の AcrPull |

公開用 ID は DB 移行ジョブを開始・変更できるため、信頼できるブランチだけに限定する。基盤の state や Key Vault の秘密値を読み取る権限は付与しない。

次の値は各 GitHub Environment の **Variables** に保存する。シークレットの値は含めない。`AZURE_DEPLOYMENT` は環境名や URL、Azure のリソース ID を含む。

```bash
REPO=felix-platform/felix-sample-app
CLIENT_ID='<この環境の公開用 ID の client ID>'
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

![Terraform で環境を分離し、GitHub Actions で staging のイメージを本番に昇格する](../../docs/azure-deployment.png)

`main` 反映後、Actions → [Deploy to Azure](../../.github/workflows/azure.yml) → Run workflow で対象を選択する。呼び出し元は Felix の共通ワークフローに `application: crm` と選択した `target` を渡す。承認と OIDC はこのリポジトリの環境設定を使う。

- **staging** は Web とバックエンドをビルドし、staging の ACR に登録する。
- **production** は同じ実行内で staging を先に公開する。staging 成功後に本番の承認を経て2イメージをダイジェスト指定で本番 ACR にコピーする。コピー元と一致しない場合は停止する。承認前に staging で手動の業務確認もできる。

Felix の `infra/azure/scripts/release.sh` は [移行ジョブ](migration/main.tf) を更新し、その実行 ID の成功を待ってから [アプリ](apps/main.tf) を更新する。ジョブは `felix migrate`、マスター登録、実行用 DB ログインの権限設定を行う。`npm run seed` やデモデータの投入は行わない。Worker は請求書 PDF と下書き EML を Azure Files に保存する。メールは送信しない。

公開後は Web・API・Worker の最新リビジョンとイメージ、Worker の稼働レプリカを確認する。

移行が失敗した場合はアプリ更新に進まない。DB とアプリ全体の自動ロールバックは行わないため、旧版と互換性のある DB 変更を先行させ、列の削除などを後続リリースに分ける。Terraform のリソース削除や置換が必要な変更は通常の公開処理で停止する。

## 5. 最初の管理者を事前登録する

初回公開だけでは CRM ユーザーは存在しない。IdP でメール確認済みの本人のアドレスを、対象環境の移行ジョブから `felix user create` で登録する。[ジョブの実行時オーバーライド](https://learn.microsoft.com/ja-jp/azure/container-apps/jobs) はこの1回だけに適用される。ジョブの管理権限がある運用担当者が対象のサブスクリプションを確認して実行する。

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
