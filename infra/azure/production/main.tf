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
  resource_provider_registrations = "none"
}

variable "felix_idp_issuer" {
  description = "Felix Auth HTTPS origin dedicated to this environment."
  type        = string
  nullable    = false
}

module "azure" {
  source           = "git::https://github.com/felix-platform/felix.git//infra/azure/app/foundation?ref=d82b76527b197cb46f01315f587f133440ecd553"
  felix_idp_issuer = var.felix_idp_issuer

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
  value = "${module.azure.deployment.origin}/"
}
