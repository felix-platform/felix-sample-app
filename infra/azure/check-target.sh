#!/usr/bin/env bash
set -euo pipefail

[[ "$TARGET" == staging || "$TARGET" == production ]]
[[ "$TF_STATE_STORAGE" =~ ^[a-z0-9]{3,24}$ ]]
[[ "$(az account show --query id -o tsv)" == "$ARM_SUBSCRIPTION_ID" ]]

jq -e --arg target "$TARGET" --arg sub "$ARM_SUBSCRIPTION_ID" '
  ("/subscriptions/" + $sub + "/resourceGroups/" + .group + "/providers/") as $base |
  .environment == $target and
  .subscription == $sub and
  .name == ("crm-" + $target) and
  .group == ("rg-" + .name) and
  ((.environment_id | ascii_downcase) == (($base + "Microsoft.App/managedEnvironments/cae-" + .name) | ascii_downcase)) and
  (if .worker_enabled == true then
    (.identities | keys == ["api", "migrate", "worker"]) and
    (.storage_name | type == "string" and length > 0)
  else
    .worker_enabled == false and (.identities | keys == ["api", "migrate"]) and .storage_name == null
  end) and
  all(.identities[]; (ascii_downcase | startswith(($base + "Microsoft.ManagedIdentity/userAssignedIdentities/") | ascii_downcase))) and
  (.registry | test("^[a-z0-9]+[.]azurecr[.]io$")) and
  (.origin | startswith("https://crm-" + $target + ".")) and
  (.origin | endswith(".azurecontainerapps.io"))
' <<< "$TF_VAR_deployment" >/dev/null

registry=$(jq -r .registry <<< "$TF_VAR_deployment")
group=$(jq -r .group <<< "$TF_VAR_deployment")
[[ "$(az acr show -n "${registry%%.*}" -g "$group" --query loginServer -o tsv)" == "$registry" ]]
domain=$(az containerapp env show -n "cae-crm-$TARGET" -g "$group" --query properties.defaultDomain -o tsv)
[[ "$(jq -r .origin <<< "$TF_VAR_deployment")" == "https://crm-$TARGET.$domain" ]]
