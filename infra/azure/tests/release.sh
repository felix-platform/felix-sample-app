#!/usr/bin/env bash
set -euo pipefail

export TARGET=production TF_STATE_STORAGE=mockstate
export TF_VAR_deployment='{"group":"rg-crm-production","origin":"https://test.invalid","registry":"mock.azurecr.io"}'
export TF_VAR_backend_digest="sha256:$(printf 'a%.0s' {1..64})"
export TF_VAR_web_digest="sha256:$(printf 'b%.0s' {1..64})"
export STAGING_REGISTRY_ID=/subscriptions/mock/resourceGroups/rg-crm-staging/providers/Microsoft.ContainerRegistry/registries/mock
export STAGING_BACKEND="$TF_VAR_backend_digest" STAGING_WEB="$TF_VAR_web_digest"
export GITHUB_SHA=mock GITHUB_RUN_ID=1 GITHUB_RUN_ATTEMPT=1
tmp=$(mktemp -d)
export TRACE="$tmp/trace" GITHUB_OUTPUT="$tmp/output"
trap 'rm -f "$TRACE" "$GITHUB_OUTPUT"; rmdir "$tmp"' EXIT

terraform() {
  echo "$*" >> "$TRACE"
  case "$*" in
    *"show -json "*) jq -n --arg action "${ACTION:-update}" '{resource_changes:[{change:{actions:[$action]}}]}' ;;
    *"output -raw job_name") echo crm-production-migrate ;;
    *"output -raw origin") echo https://test.invalid ;;
    *"init "*|*"apply "*|*"plan "*) ;;
    *) return 1 ;;
  esac
}
az() {
  case "$*" in
    "containerapp job start "*) echo release-42 ;;
    "containerapp job execution show "*"--job-execution-name release-42"*) echo "${MIGRATION:-Succeeded}" ;;
    "containerapp show "*)
      jq -n --arg name "$4" --arg b "mock.azurecr.io/backend@$TF_VAR_backend_digest" --arg w "mock.azurecr.io/web@$TF_VAR_web_digest" '
        {properties:{latestReadyRevisionName:"rev",latestRevisionName:"rev",template:{containers:
          (if ($name|endswith("-worker")) then [{name:"worker",image:$b}]
           else [{name:"api",image:$b},{name:"web",image:$w}] end)}}}' ;;
    "containerapp revision show "*) jq -n --arg state "${WORKER:-Running}" '{properties:{active:true,replicas:1,runningState:$state}}' ;;
    "acr import "*) ;;
    "acr repository show "*backend:*) echo "${DIGEST:-$STAGING_BACKEND}" ;;
    "acr repository show "*web:*) echo "$STAGING_WEB" ;;
    *) return 1 ;;
  esac
}
curl() {
  case "$*" in
    */auth/me) echo null ;;
    */graphql) echo 401 ;;
    */) echo '<div id="root"></div>' ;;
    *) return 1 ;;
  esac
}
sleep() { :; }
export -f terraform az curl sleep

bash images.sh
grep -qx "backend=$STAGING_BACKEND" "$GITHUB_OUTPUT"
grep -qx "web=$STAGING_WEB" "$GITHUB_OUTPUT"
if DIGEST="$STAGING_WEB" bash images.sh; then exit 1; fi

cd ../..
bash infra/azure/release.sh
grep -q 'key=crm/production/apps.tfstate' "$TRACE"
grep -q 'apps apply ' "$TRACE"
: > "$TRACE"
if MIGRATION=Failed bash infra/azure/release.sh; then exit 1; fi
if grep -q 'apps apply ' "$TRACE"; then exit 1; fi
: > "$TRACE"
if ACTION=delete bash infra/azure/release.sh; then exit 1; fi
if grep -q ' apply ' "$TRACE"; then exit 1; fi
if WORKER=Failed bash infra/azure/release.sh; then exit 1; fi
echo "Release checks passed"
