terraform {
  required_version = ">= 1.11"
  backend "s3" {
    encrypt      = true
    use_lockfile = true
  }

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "6.73.0"
    }
  }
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

provider "aws" {
  region              = var.deployment.region
  allowed_account_ids = [var.deployment.account]
}

variable "web_digest" {
  type = string
}

module "apps" {
  source = "git::https://github.com/felix-platform/felix.git//infra/aws/modules/ecs-services?ref=3fca7bc231672d9f8881182e00190eb2ebc3fa77"

  deployment          = var.deployment
  felix_idp_client_id = var.felix_idp_client_id
  backend_digest      = var.backend_digest
  web_digest          = var.web_digest
}

output "services" {
  value = module.apps.services
}

output "origin" {
  value = module.apps.origin
}
