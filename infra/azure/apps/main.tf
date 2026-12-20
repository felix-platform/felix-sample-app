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

module "apps" {
  source = "git::https://github.com/felix-platform/felix.git//infra/azure/modules/container-apps?ref=b1432932ca2f26508713fb58df4aaef7e822ac26"

  deployment          = var.deployment
  felix_idp_client_id = var.felix_idp_client_id
  backend_digest      = var.backend_digest
  web_digest          = var.web_digest
}

output "origin" {
  value = module.apps.origin
}
