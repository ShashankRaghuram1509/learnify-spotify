# Secrets reach the containers as environment variables that ECS reads from Secrets Manager at task start;
# they never appear in the task definitions. Generated values are also in the Terraform state, so protect it.

# RS256 key that user-service signs access tokens with; the other services verify them through its JWKS
# endpoint. Replacing it signs everyone out.
resource "tls_private_key" "jwt" {
  algorithm = "RSA"
  rsa_bits  = 2048
}

resource "random_password" "admin" {
  length           = 20
  min_upper        = 2
  min_lower        = 2
  min_numeric      = 2
  min_special      = 1
  override_special = "!#%*-_+?"
}

resource "random_password" "demo" {
  length      = 16
  special     = false
  min_upper   = 2
  min_lower   = 2
  min_numeric = 2
}

# Keys of other companies' services. The ones left empty are neither stored nor passed to a service.
locals {
  optional_secrets = {
    RAZORPAY_KEY_SECRET     = var.razorpay_key_secret
    RAZORPAY_WEBHOOK_SECRET = var.razorpay_webhook_secret
    ANTHROPIC_API_KEY       = var.anthropic_api_key
    ADZUNA_API_KEY          = var.adzuna_api_key
    RAPIDAPI_KEY            = var.rapidapi_key
  }
}

resource "aws_secretsmanager_secret" "app" {
  name_prefix             = "${local.name}/app-"
  description             = "Learnify service credentials: database, broker, JWT signing key, Razorpay, Anthropic, job boards"
  recovery_window_in_days = 7
}

resource "aws_secretsmanager_secret_version" "app" {
  secret_id = aws_secretsmanager_secret.app.id
  secret_string = jsonencode(merge(
    {
      DB_PASSWORD         = random_password.db.result
      RABBITMQ_PASSWORD   = random_password.mq.result
      JWT_PRIVATE_KEY_PEM = tls_private_key.jwt.private_key_pem_pkcs8
    },
    { for name, value in local.optional_secrets : name => value if nonsensitive(value != "") },
  ))
}

# Sign-in for the first admin account (change the password after signing in), plus the demo accounts'
# password when demo_data is on. Read it with:
#   aws secretsmanager get-secret-value --secret-id $(terraform output -raw admin_secret) --query SecretString
resource "aws_secretsmanager_secret" "admin" {
  name_prefix             = "${local.name}/admin-"
  description             = "Learnify first admin account (and demo accounts when demo_data is on)"
  recovery_window_in_days = 7
}

resource "aws_secretsmanager_secret_version" "admin" {
  secret_id = aws_secretsmanager_secret.admin.id
  secret_string = jsonencode(merge(
    {
      email    = var.admin_email
      password = random_password.admin.result
    },
    var.demo_data ? { demo_password = random_password.demo.result } : {},
  ))
}
