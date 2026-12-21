# AWS に公開する

[Felix の AWS モジュール](https://github.com/felix-platform/felix/tree/d82b76527b197cb46f01315f587f133440ecd553/infra/aws) を使う。基盤は環境ごとに Terraform で作成する。[変更内容](../../README.md#github-actions-で配備する) に応じて、`main` からステージング、`release` から本番を更新する。Azure の契約やリソースは不要。

![ALB は Web を経由して API へ転送する。API・Worker・移行タスクが RDS に接続する](../../docs/aws-managed.png)

| 項目 | [staging](staging/main.tf) | [production](production/main.tf) |
| --- | --- | --- |
| GitHub Environment | `aws-staging` | `aws-production` |
| リージョン | 東京 | 東京 |
| VPC | `10.50.0.0/16` | `10.51.0.0/16` |
| NAT Gateway | 1台 | 2台 |
| Amazon RDS for PostgreSQL 17 | db.t4g.micro、Single-AZ | db.m7g.large、Multi-AZ |
| DB 自動バックアップ | 7日保持 | 35日保持 |
| Web と API のタスク数 | 1 | 2 |
| Worker のタスク数 | 1 | 1 |

ALB が HTTPS を受け、Fargate タスク内の [Nginx](../../apps/web/nginx.conf) に HTTP で転送する。Nginx は React の成果物を配信し、`/auth` と `/graphql` を同一タスクの Hono に転送する。タスクはプライベートサブネットで動く。RDS にパブリック IP を付けず、接続は TLS でホスト名と証明書を検証する。請求書 PDF と下書き EML は Worker 専用の EFS に保存する。

## 1. 環境を準備する

Terraform 1.11 以上、AWS CLI v2、GitHub CLI、jq、Bash を使う。以下のコマンドはリポジトリ直下から実行する。最初に staging で行い、本番はアカウントと保存先、ホスト名、Environment を切り替えて繰り返す。

- AWS アカウントと利用リージョン、CIDR の重複、RDS クラスの提供状況とクォータを確認する。ALB、NAT Gateway、ECS、RDS、EFS などは staging でも課金対象になる。
- 同じアカウントの Route 53 に委任済みの公開ホストゾーンを用意する。ACM で証明書を発行して A レコードを追加するため、未使用のサブドメインを選ぶ。
- 東京リージョンで[Terraform state 用の S3 バケット](https://developer.hashicorp.com/terraform/language/backend/s3)を準備する。基盤用と初期構築用を分け、環境ごとに暗号化、バージョニング、パブリックアクセスのブロックを設定する。基盤 state は DB 接続情報とセッション鍵を含むため、管理者に限定する。
- [GitHub の OIDC プロバイダー](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws) を AWS IAM に登録する。URL は `https://token.actions.githubusercontent.com`、対象者は `sts.amazonaws.com`。既存の登録を利用できる。
- リポジトリの Settings → Environments に `aws-staging` と `aws-production` を用意する。Deployment branches and tags では `aws-staging` に `main` ブランチだけ、`aws-production` に `release` ブランチだけを許可する。

### GitHub の OIDC 識別子

IAM の信頼先はリポジトリと Environment に限定する。対象リポジトリで [subject の形式](https://docs.github.com/en/actions/reference/security/oidc) を確認する。

```bash
REPO=felix-platform/felix-sample-app
gh api "repos/$REPO/actions/oidc/customization/sub"
gh api "repos/$REPO" --jq '"\(.owner.login)@\(.owner.id)/\(.name)@\(.id)"'
```

`use_immutable_subject` が有効な場合は2行目の API で取得した `所有者@ID/リポジトリ@ID` を使う。従来形式なら `所有者/リポジトリ` を使う。フォーク先では自分の値に変更する。共通モジュールが `repo:` と `:environment:aws-staging` または `:environment:aws-production` を付ける。カスタム subject を使う場合は独自の公開ロールと信頼ポリシーを用意する。

## 2. 基盤を作成する

`infra/aws/staging/terraform.tfvars` に、対象環境の設定を保存する。以下は記入例。`*.tfvars` は Git の管理対象外。

```hcl
account_id       = "123456789012"
hostname         = "crm-staging.example.com"
hosted_zone_id   = "Z01234567890EXAMPLE"
felix_idp_issuer = "https://auth-staging.example.com"
github = {
  repository = "felix-platform@370527869/felix-sample-app@1501442553"
}
```

`github` を省略した場合、Terraform はデプロイ用ロールを作成しない。既存のロールを使う場合は [権限の例](https://github.com/felix-platform/felix/blob/d82b76527b197cb46f01315f587f133440ecd553/infra/aws/modules/github-actions/main.tf) を参照。公開ロールには基盤 state や Secrets Manager の値を読む権限を付けない。タスク定義を書き換えて実行できる強い権限があるため、承認対象のコードと Dockerfile を確認する。

```bash
ENV=staging
export AWS_REGION=ap-northeast-1
DIR="infra/aws/$ENV"
FOUNDATION_BUCKET=example-crm-foundation-staging

aws sts get-caller-identity
terraform -chdir="$DIR" init -backend-config="bucket=$FOUNDATION_BUCKET" -backend-config="region=$AWS_REGION"
terraform -chdir="$DIR" plan -out=foundation.tfplan
terraform -chdir="$DIR" apply foundation.tfplan
terraform -chdir="$DIR" output -raw callback_url
```

適用前に作成・更新・削除の一覧を確認する。基盤の保存先は `foundation/crm/<環境名>/terraform.tfstate`。本番は `production/terraform.tfvars` を別途作成し、`ENV=production` で本番用のバケットを使う。

基盤の自動適用は `infra-aws-staging` または `infra-aws-production` を使い、`TF_INFRA_VARS_JSON` に上記の環境別設定を JSON で指定する。アプリ用ロールに state への権限は不要。

## 3. 認証と公開設定

ステージングと本番で異なる [Felix Auth の発行元](https://github.com/felix-platform/felix/tree/d82b76527b197cb46f01315f587f133440ecd553/infra#公開クライアントを手動で登録する)を使う。`felix_idp_issuer` は同じ環境の認証サーバーの HTTPS オリジンを指定する。末尾に `/` は付けない。対象環境の管理者が次の手順でアプリを登録する。

1. 対象環境の Felix Auth の「アプリケーションを作成」で「Felix SDK（公開クライアント）」を選ぶ。
2. アプリケーション名（例 `crm`）と `terraform -chdir="$DIR" output -raw callback_url` で確認した URL を入力し、「作成」を押す。
3. 発行された公開 ID を GitHub Environment（`aws-staging`、`aws-production`）の **Variables** に `FELIX_IDP_CLIENT_ID` として保存する。ステージングと本番で別々の ID を使う。

配備ジョブは公開 ID と発行元を確認し、Web のビルド引数 `VITE_FELIX_IDP_CLIENT_ID` と `VITE_FELIX_IDP_ISSUER` に渡す。GitHub に Web 専用の変数を追加する必要はない。値を変更したら再配備して Web を再ビルドする。Felix Auth への登録や更新は行わない。

API には `FELIX_IDP_CLIENT_ID` と `FELIX_IDP_ISSUER` を設定する。ALB のヘルスチェックは `/auth/health` を使う。以前の基盤を利用する場合はターゲットグループのパスも更新する。

次の変数を **対象の** GitHub Environment に登録する。`AWS_DEPLOYMENT` は接続先情報や ARN を含むが、秘密値を含まない。基盤に変更があれば再登録する。

```bash
REPO=felix-platform/felix-sample-app
# 画面で設定済みなら次の1行は省略。対話入力で Felix Auth の公開 ID を貼り付ける。
gh variable set FELIX_IDP_CLIENT_ID --repo "$REPO" --env "aws-$ENV"
ROLE_ARN=$(terraform -chdir="$DIR" output -raw deploy_role_arn)
gh variable set AWS_DEPLOY_ROLE_ARN --repo "$REPO" --env "aws-$ENV" --body "$ROLE_ARN"
terraform -chdir="$DIR" output -json deployment | jq -ce . |
  gh variable set AWS_DEPLOYMENT --repo "$REPO" --env "aws-$ENV"
```

独自ロールの場合は `ROLE_ARN` にその ARN を指定する。各ロールには自環境の ECR だけを許可する。

### 初期構築と既存環境の引き継ぎ

[実行環境](apps/main.tf) は管理者が環境別の state で管理する。新規環境では初回イメージを登録し、基盤の `deployment` 出力、`backend_digest`、`web_digest`、`felix_idp_client_id` を渡す。空の DB でだけ `provision_services = false` を使い、[初回の DB 移行](https://github.com/felix-platform/felix/tree/d82b76527b197cb46f01315f587f133440ecd553/infra/aws#初回の-db-移行) が成功してから同じイメージで `true` にする。既存の環境で `false` に戻すとサービスの削除が計画される。

既存環境のアプリ配備に state の移動は不要。旧 `migration.tfstate` がある場合、[移行リソースの引き継ぎ](https://github.com/felix-platform/felix/tree/d82b76527b197cb46f01315f587f133440ecd553/infra#既存の移行タスクやジョブを引き継ぐ) を終えるまで `apps/` に Terraform を適用しない。

## 4. アプリを公開する

初回にリポジトリの Actions 変数で AWS を選ぶ。環境ごとの設定が完了してから一度だけ実行する。

```bash
gh variable set DEPLOY_CLOUD --repo "$REPO" --body aws
```

[Deploy](../../.github/workflows/deploy.yml) は `main` への push で `aws-staging`、`release` への push で `aws-production` の設定を使う。本番への配備はステージングにアクセスしない。

1. `AWS_DEPLOYMENT` と `FELIX_IDP_CLIENT_ID` を検査する。
2. [Dockerfile](../../Dockerfile) の `web` と `aws-backend` を対象のコミットからビルドし、自環境の ECR に登録する。`aws-backend` は通常の `backend` に [RDS 公開 CA バンドル](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/UsingWithRDS.SSL.html)を追加する。ダウンロード時の SHA-256 が変わった場合は、AWS の公開元と内容を確認して Dockerfile のチェックサムを更新する。
3. 新しいバックエンドイメージを指定した ECS タスク定義を登録し、移行タスクで `npm run deploy:db --workspace @crm/api` を実行する。マイグレーション、初期ロール、実行用 DB ログインを設定する。デモデータは投入しない。
4. 移行成功後に [ECS サービス](apps/main.tf) を更新する。デプロイ時には ECR のダイジェスト、移行タスクの終了コード、サービスの稼働数とタスク定義 ARN を照合する。AWS CLI で更新し、Terraform は実行しない。

移行に失敗したら CloudWatch Logs の `/ecs/crm-<環境名>/migrate` と ECS の実行 ARN を確認する。待機がタイムアウトしてもタスクが実行中の可能性がある。実行結果を確認してから再実行する。サービスは ECS のデプロイサーキットブレーカーを使う。DB の変更は自動で戻らないため、旧版でも動く変更を先に行う。

## 5. 最初の管理者を登録する

初回公開が成功した直後、Felix Auth のメール確認を済ませた管理者を CRM に事前登録する。対象環境の運用担当者が、移行タスクのコマンドだけを上書きして1回実行する。メールアドレスはタスクの実行情報に含まれる。

```bash
CLUSTER="crm-$ENV"
NETWORK=$(terraform -chdir="$DIR" output -json deployment |
  jq -c '{awsvpcConfiguration:{subnets,securityGroups:[.tasks.migrate.security_group],assignPublicIp:"DISABLED"}}')
read -r -p '管理者の確認済みメールアドレスを入力してください ' EMAIL
OVERRIDES=$(jq -nc --arg email "$EMAIL" '{containerOverrides:[{name:"migrate",command:["node","node_modules/.bin/felix","user","create","--email",$email,"--role","ADMIN"]}]}')
TASK=$(aws ecs run-task --cluster "$CLUSTER" --launch-type FARGATE \
  --task-definition "$CLUSTER-migrate" --network-configuration "$NETWORK" --overrides "$OVERRIDES" |
  jq -er '.tasks[0].taskArn')
aws ecs wait tasks-stopped --cluster "$CLUSTER" --tasks "$TASK"
aws ecs describe-tasks --cluster "$CLUSTER" --tasks "$TASK" |
  jq -e '.tasks[0].containers[] | select(.name=="migrate") | .exitCode == 0'
```

ログイン、顧客の登録、請求書の承認、EFS への PDF と下書きの保存を確認する。メールの外部送信は行わない。

## 拡張と更新

アプリ固有のリソースは `staging/` や `production/` に追加する。例えば本番環境にプライベートな追加サービスを作る場合は `module.aws.vpc_id`、`module.aws.deployment.subnets` を参照できる。共通基盤の更新時は AWS 側の3つの `main.tf` の `ref` と `.github/workflows/deploy.yml` の各 `uses` の SHA を同じコミットに揃える。
