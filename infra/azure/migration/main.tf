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
  source = "git::https://github.com/felix-platform/felix.git//infra/azure/migration?ref=ffea49fa4aab8ef20b46e7ad29ec02b758643757"

  deployment     = var.deployment
  backend_digest = var.backend_digest
  command        = ["npm", "run", "deploy:db", "--workspace", "@crm/api"]
}

output "job_name" {
  value = module.migration.name
}
