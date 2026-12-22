# --- Naming and placement ---------------------------------------------------------------------------------

variable "project" {
  description = "Short name used in resource names and tags."
  type        = string
  default     = "learnify"

  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{1,11}$", var.project))
    error_message = "Use 2 to 12 lowercase letters, digits or hyphens, starting with a letter."
  }
}

variable "environment" {
  description = "Environment name, for example prod or staging. Part of every resource name."
  type        = string
  default     = "prod"

  validation {
    condition     = can(regex("^[a-z][a-z0-9]{1,7}$", var.environment))
    error_message = "Use 2 to 8 lowercase letters or digits, starting with a letter."
  }
}

variable "region" {
  description = "AWS region for the stack. Mumbai (ap-south-1) suits an Indian audience paying in rupees."
  type        = string
  default     = "ap-south-1"
}

variable "vpc_cidr" {
  description = "Address range of the VPC."
  type        = string
  default     = "10.40.0.0/16"
}

variable "az_count" {
  description = "Availability zones to spread subnets over. The database and load balancer need at least two."
  type        = number
  default     = 2

  validation {
    condition     = var.az_count >= 2 && var.az_count <= 3
    error_message = "Use 2 or 3."
  }
}

variable "availability_zones" {
  description = "Exact zones to use, for example [\"ap-south-1a\", \"ap-south-1b\"]. Empty picks the first az_count zones. Set it if AWS reports a zone that CloudFront VPC origins do not support."
  type        = list(string)
  default     = []

  validation {
    condition     = length(var.availability_zones) == 0 || (length(var.availability_zones) >= 2 && length(var.availability_zones) <= 3)
    error_message = "List 2 or 3 zones, or leave it empty."
  }
}

# --- Application ------------------------------------------------------------------------------------------

variable "image_tag" {
  description = "Tag of the six service images in ECR (push-images.ps1 prints it). Leave empty on the first apply: the services are created with no running tasks until images exist."
  type        = string
  default     = ""
}

variable "cpu_architecture" {
  description = "CPU of the Fargate tasks: X86_64, or ARM64 (Graviton, cheaper) when images are built for linux/arm64."
  type        = string
  default     = "X86_64"

  validation {
    condition     = contains(["X86_64", "ARM64"], var.cpu_architecture)
    error_message = "Use X86_64 or ARM64."
  }
}

variable "task_cpu" {
  description = "CPU units per service task (1024 = 1 vCPU)."
  type        = number
  default     = 512
}

variable "task_memory" {
  description = "Memory per service task, in MiB. Must suit task_cpu (512 CPU allows 1024 to 4096)."
  type        = number
  default     = 1024
}

variable "desired_count" {
  description = "Running tasks per service once image_tag is set. Use 2 or more for availability across zones."
  type        = number
  default     = 1
}

variable "admin_email" {
  description = "Email of the first admin account. Its password is generated and kept in Secrets Manager."
  type        = string

  validation {
    condition     = can(regex("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$", var.admin_email))
    error_message = "Give an email address."
  }
}

variable "demo_data" {
  description = "Create the demo courses and the student, teacher and admin demo accounts. For a demo environment only; their shared password goes into the admin secret."
  type        = bool
  default     = false
}

variable "payments_provider" {
  description = "razorpay, or simulated: checkouts complete without charging anyone, so use simulated only for a demo environment."
  type        = string
  default     = "razorpay"

  validation {
    condition     = contains(["razorpay", "simulated"], var.payments_provider)
    error_message = "Use razorpay or simulated."
  }
}

variable "razorpay_key_id" {
  description = "Razorpay key id (rzp_test_... while testing, rzp_live_... in production)."
  type        = string
  default     = ""

  validation {
    condition     = var.payments_provider != "razorpay" || var.razorpay_key_id != ""
    error_message = "Set razorpay_key_id and razorpay_key_secret, or set payments_provider = \"simulated\" for a demo environment."
  }
}

variable "razorpay_key_secret" {
  description = "Razorpay key secret. Prefer the TF_VAR_razorpay_key_secret environment variable over writing it in a file."
  type        = string
  default     = ""
  sensitive   = true

  validation {
    condition     = var.payments_provider != "razorpay" || var.razorpay_key_secret != ""
    error_message = "Set razorpay_key_secret, or set payments_provider = \"simulated\" for a demo environment."
  }
}

variable "extra_web_origins" {
  description = "More origins allowed to call the API from a browser and to receive payment redirects, for example http://localhost:19006 to try the local web app against this stack."
  type        = list(string)
  default     = []
}

# --- Custom domain (optional) -----------------------------------------------------------------------------

variable "domain_name" {
  description = "Your own domain for the app, for example learn.example.com. Empty uses the CloudFront address (https://dxxxx.cloudfront.net)."
  type        = string
  default     = ""
}

variable "certificate_arn" {
  description = "ACM certificate for domain_name. CloudFront only accepts certificates from us-east-1."
  type        = string
  default     = ""

  validation {
    condition     = var.domain_name == "" || startswith(var.certificate_arn, "arn:aws:acm:us-east-1:")
    error_message = "A custom domain needs an ACM certificate ARN from us-east-1."
  }
}

variable "cloudfront_price_class" {
  description = "PriceClass_200 includes India and most of Asia; PriceClass_All adds South America and Oceania."
  type        = string
  default     = "PriceClass_200"
}

# --- Database ---------------------------------------------------------------------------------------------

variable "db_instance_class" {
  description = "RDS instance size. db.t4g.micro is enough to start; move to db.t4g.small or larger as traffic grows."
  type        = string
  default     = "db.t4g.micro"
}

variable "db_engine_version" {
  description = "PostgreSQL major version (the same as docker-compose.yml)."
  type        = string
  default     = "17"
}

variable "db_allocated_storage" {
  description = "Initial storage in GiB."
  type        = number
  default     = 20
}

variable "db_max_allocated_storage" {
  description = "Storage autoscaling limit in GiB."
  type        = number
  default     = 100
}

variable "db_multi_az" {
  description = "Keep a standby database in a second zone (roughly doubles the database cost)."
  type        = bool
  default     = false
}

variable "db_backup_retention_days" {
  description = "Days of automated backups and point-in-time restore."
  type        = number
  default     = 7
}

variable "db_deletion_protection" {
  description = "Refuse to delete the database. Set to false and apply before terraform destroy."
  type        = bool
  default     = true
}

variable "db_pool_size" {
  description = "Database connections per task. Five services x tasks x this must stay under the instance's limit (about 80 on db.t4g.micro)."
  type        = number
  default     = 5
}

# --- Message broker ---------------------------------------------------------------------------------------

variable "mq_engine_version" {
  description = "Amazon MQ RabbitMQ version. List what your region offers with: aws mq describe-broker-engine-types --engine-type RABBITMQ"
  type        = string
  default     = "3.13"
}

variable "mq_instance_type" {
  description = "Broker size. mq.t3.micro is for trials; use mq.m7g.medium or larger in production."
  type        = string
  default     = "mq.t3.micro"
}

variable "mq_deployment_mode" {
  description = "SINGLE_INSTANCE, or CLUSTER_MULTI_AZ for three nodes across zones (needs a larger instance type)."
  type        = string
  default     = "SINGLE_INSTANCE"

  validation {
    condition     = contains(["SINGLE_INSTANCE", "CLUSTER_MULTI_AZ"], var.mq_deployment_mode)
    error_message = "Use SINGLE_INSTANCE or CLUSTER_MULTI_AZ."
  }
}

# --- Operations -------------------------------------------------------------------------------------------

variable "log_retention_days" {
  description = "Days to keep service logs in CloudWatch."
  type        = number
  default     = 30
}

variable "enable_container_insights" {
  description = "CloudWatch Container Insights for the cluster (extra CloudWatch cost)."
  type        = bool
  default     = false
}

variable "enable_execute_command" {
  description = "Allow `aws ecs execute-command` into running tasks, for debugging."
  type        = bool
  default     = false
}
