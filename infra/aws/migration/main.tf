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
}

variable "backend_digest" {
  type = string
}

provider "aws" {
  region              = var.deployment.region
  allowed_account_ids = [var.deployment.account]
}

module "migration" {
  source = "git::https://github.com/felix-platform/felix.git//infra/aws/modules/ecs-task?ref=507d794e2173b7e3cf3e4af4a8fa7f3a96612bc8"

  deployment     = var.deployment
  workload       = "migrate"
  backend_digest = var.backend_digest
  command        = ["npm", "run", "deploy:db", "--workspace", "@crm/api"]
}

output "task_definition" {
  value = module.migration.arn
}
