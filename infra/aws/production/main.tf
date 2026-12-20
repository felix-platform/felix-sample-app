terraform {
  required_version = ">= 1.11"
  backend "s3" {
    encrypt      = true
    use_lockfile = true
    key          = "foundation/crm/production/terraform.tfstate"
  }

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "6.73.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "3.9.1"
    }
  }
}

variable "account_id" {
  type = string
}

variable "hostname" {
  type = string
}

variable "hosted_zone_id" {
  type = string
}

variable "github" {
  type = object({
    repository         = string
    release_bucket     = string
    staging_account_id = optional(string)
  })
  default = null
}

provider "aws" {
  region              = "ap-northeast-1"
  allowed_account_ids = [var.account_id]
}

variable "felix_idp_issuer" {
  description = "Felix Auth HTTPS origin dedicated to this environment."
  type        = string
  nullable    = false
}

module "aws" {
  source           = "git::https://github.com/felix-platform/felix.git//infra/aws?ref=1d084698f7331438bab2e48d49151364a46da23b"
  felix_idp_issuer = var.felix_idp_issuer

  name                    = "crm"
  environment             = "production"
  vpc_cidr                = "10.51.0.0/16"
  hostname                = var.hostname
  hosted_zone_id          = var.hosted_zone_id
  github                  = var.github
  postgres_instance_class = "db.m7g.large"
}

output "deployment" {
  value = module.aws.deployment
}

output "callback_url" {
  value = "${module.aws.deployment.origin}/"
}

output "deploy_role_arn" {
  value = module.aws.deploy_role_arn
}
