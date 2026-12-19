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
  source = "git::https://github.com/felix-platform/felix.git//infra/azure/modules/container-apps?ref=32bbfb6fee69f5cbcba36898e3c382b11785e30e"

  deployment     = var.deployment
  backend_digest = var.backend_digest
  web_digest     = var.web_digest
}

output "origin" {
  value = module.apps.origin
}
