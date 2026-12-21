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

variable "felix_idp_client_id" {
  description = "Public ID from the Felix Auth console for this environment."
  type        = string
  nullable    = false
}

variable "backend_digest" {
  type = string
}

variable "web_digest" {
  type = string
}

variable "provision_services" {
  description = "Set false only for the first migration in an empty environment."
  type        = bool
  default     = true
  nullable    = false
}

module "apps" {
  source = "git::https://github.com/felix-platform/felix.git//infra/azure/app?ref=d82b76527b197cb46f01315f587f133440ecd553"

  deployment          = var.deployment
  felix_idp_client_id = var.felix_idp_client_id
  backend_digest      = var.backend_digest
  web_digest          = var.web_digest
  command             = ["npm", "run", "deploy:db", "--workspace", "@crm/api"]
  provision_services  = var.provision_services
}

output "origin" {
  value = module.apps.origin
}
