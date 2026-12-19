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

variable "web_digest" {
  type = string
}

module "apps" {
  source = "git::https://github.com/felix-platform/felix.git//infra/azure/modules/container-apps?ref=507d794e2173b7e3cf3e4af4a8fa7f3a96612bc8"

  deployment     = var.deployment
  backend_digest = var.backend_digest
  web_digest     = var.web_digest
}

output "origin" {
  value = module.apps.origin
}
