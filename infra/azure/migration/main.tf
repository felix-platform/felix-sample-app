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
  validation {
    condition     = can(regex("^https://[a-z0-9.-]+(:[0-9]+)?$", var.deployment.felix_idp_issuer))
    error_message = "Refresh the environment deployment output with the Felix Auth issuer before deploying."
  }
}

variable "backend_digest" {
  type = string
}

module "migration" {
  source = "git::https://github.com/felix-platform/felix.git//infra/azure/modules/container-app-job?ref=929501318ab0933dd4701927b5c4181d9857f254"

  deployment     = var.deployment
  backend_digest = var.backend_digest
  command        = ["npm", "run", "deploy:db", "--workspace", "@crm/api"]
}

output "job_name" {
  value = module.migration.name
}
