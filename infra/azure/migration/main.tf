terraform {
  required_version = ">= 1.11"
  backend "azurerm" {
    use_azuread_auth = true
  }

  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "4.81.0"
    }
  }
}

provider "azurerm" {
  features {}
  resource_provider_registrations = "none"
}

variable "deployment" {
  type = any
}

variable "backend_digest" {
  type = string
}

module "migration" {
  source = "git::https://github.com/felix-platform/felix.git//infra/azure/modules/container-app-job?ref=5f6bc0c9b2d6ba7d81eb4f3f2e6186a4a7b37dc8"

  deployment     = var.deployment
  backend_digest = var.backend_digest
  command        = ["npm", "run", "deploy:db", "--workspace", "@crm/api"]
}

output "job_name" {
  value = module.migration.name
}
