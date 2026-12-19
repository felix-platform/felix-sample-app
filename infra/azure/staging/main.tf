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
    tls = {
      source  = "hashicorp/tls"
      version = "4.4.2"
    }
  }
}

provider "azurerm" {
  features {}
}

module "azure" {
  source = "git::https://github.com/felix-platform/felix.git//infra/azure?ref=32bbfb6fee69f5cbcba36898e3c382b11785e30e"

  name        = "crm"
  environment = "staging"
  vnet_cidr   = "10.40.0.0/16"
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
