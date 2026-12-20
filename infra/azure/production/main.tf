terraform {
  required_version = ">= 1.11"
  backend "azurerm" {
    use_azuread_auth = true
    container_name   = "felix-infra-production"
    key              = "crm/production/foundation.tfstate"
  }

  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "4.81.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "3.9.1"
    }
  }
}

provider "azurerm" {
  features {}
}

module "azure" {
  source = "git::https://github.com/felix-platform/felix.git//infra/azure?ref=507d794e2173b7e3cf3e4af4a8fa7f3a96612bc8"

  name         = "crm"
  environment  = "production"
  vnet_cidr    = "10.41.0.0/16"
  postgres_sku = "GP_Standard_D2s_v3"
}

output "deployment" {
  value = module.azure.deployment
}

output "vault_name" {
  value = module.azure.vault_name
}

output "callback_url" {
  value = "${module.azure.deployment.origin}/auth/callback"
}
