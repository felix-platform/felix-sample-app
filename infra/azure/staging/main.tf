terraform {
  required_version = ">= 1.11"
  backend "azurerm" {
    use_azuread_auth = true
    container_name   = "felix-infra-staging"
    key              = "crm/staging/foundation.tfstate"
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
  source = "git::https://github.com/felix-platform/felix.git//infra/azure?ref=2bc6f96c38f003fceec2f945a262c6dc80c5ce81"

  name         = "crm"
  location     = "japaneast"
  environment  = "staging"
  vnet_cidr    = "10.40.0.0/16"
  postgres_sku = "B_Standard_B1ms"
}

output "deployment" {
  value = module.azure.deployment
}

output "vault_name" {
  value = module.azure.vault_name
}

output "callback_url" {
  value = "${module.azure.origin}/auth/callback"
}
