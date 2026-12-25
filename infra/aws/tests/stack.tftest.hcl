# Runs the whole configuration against a mocked AWS provider: no AWS account or credentials needed, nothing is
# created. Run with:  terraform init -backend=false  then  terraform test

mock_provider "aws" {
  mock_data "aws_availability_zones" {
    defaults = {
      names = ["ap-south-1a", "ap-south-1b", "ap-south-1c"]
    }
  }

  # The provider still checks that policies are JSON, so mocked policy documents need a real one.
  mock_data "aws_iam_policy_document" {
    defaults = {
      json = "{\"Version\":\"2012-10-17\",\"Statement\":[{\"Effect\":\"Allow\",\"Principal\":{\"Service\":\"ecs-tasks.amazonaws.com\"},\"Action\":\"sts:AssumeRole\"}]}"
    }
  }

  mock_data "aws_ec2_managed_prefix_list" {
    defaults = {
      id = "pl-9aa247f3"
    }
  }

  mock_resource "aws_mq_broker" {
    defaults = {
      instances = [{
        console_url = "https://b-1234.mq.ap-south-1.on.aws"
        ip_address  = ""
        endpoints   = ["amqps://b-1234.mq.ap-south-1.on.aws:5671"]
      }]
    }
  }

  mock_resource "aws_db_instance" {
    defaults = {
      address = "learnify-prod.abc123.ap-south-1.rds.amazonaws.com"
      port    = 5432
    }
  }

  mock_resource "aws_cloudfront_distribution" {
    defaults = {
      domain_name = "d111111abcdef8.cloudfront.net"
      arn         = "arn:aws:cloudfront::123456789012:distribution/E2EXAMPLE"
    }
  }

  mock_resource "aws_ecr_repository" {
    defaults = {
      repository_url = "123456789012.dkr.ecr.ap-south-1.amazonaws.com/learnify-prod/service"
    }
  }

  mock_resource "aws_secretsmanager_secret" {
    defaults = {
      arn = "arn:aws:secretsmanager:ap-south-1:123456789012:secret:learnify-prod/app-AbCdEf"
    }
  }

  # The provider also checks ARN arguments, so resources whose ARNs are passed on get realistic ones.
  mock_resource "aws_lb" {
    defaults = {
      arn      = "arn:aws:elasticloadbalancing:ap-south-1:123456789012:loadbalancer/app/learnify-prod/50dc6c495c0c9188"
      dns_name = "internal-learnify-prod-123456789.ap-south-1.elb.amazonaws.com"
    }
  }

  mock_resource "aws_lb_target_group" {
    defaults = {
      arn = "arn:aws:elasticloadbalancing:ap-south-1:123456789012:targetgroup/learnify-prod-gateway/73e2d6bc24d8a067"
    }
  }

  mock_resource "aws_iam_role" {
    defaults = {
      arn = "arn:aws:iam::123456789012:role/learnify-prod-role"
    }
  }

  mock_resource "aws_ecs_cluster" {
    defaults = {
      id  = "arn:aws:ecs:ap-south-1:123456789012:cluster/learnify-prod"
      arn = "arn:aws:ecs:ap-south-1:123456789012:cluster/learnify-prod"
    }
  }

  mock_resource "aws_ecs_task_definition" {
    defaults = {
      arn = "arn:aws:ecs:ap-south-1:123456789012:task-definition/learnify-prod-service:1"
    }
  }

  mock_resource "aws_service_discovery_http_namespace" {
    defaults = {
      arn = "arn:aws:servicediscovery:ap-south-1:123456789012:namespace/ns-abcdefghijklmnop"
    }
  }

  mock_resource "aws_cloudfront_function" {
    defaults = {
      arn = "arn:aws:cloudfront::123456789012:function/learnify-prod-spa-routes"
    }
  }

  mock_resource "aws_s3_bucket" {
    defaults = {
      arn                         = "arn:aws:s3:::learnify-prod-bucket"
      bucket_regional_domain_name = "learnify-prod-bucket.s3.ap-south-1.amazonaws.com"
    }
  }
}

variables {
  admin_email       = "admin@example.com"
  payments_provider = "simulated"
}

run "first_apply_starts_no_tasks" {
  assert {
    condition     = alltrue([for service in aws_ecs_service.service : service.desired_count == 0])
    error_message = "Services must stay at zero tasks until image_tag names pushed images."
  }
}

run "services_are_wired_like_docker_compose" {
  variables {
    image_tag = "20261221-1200"
  }

  assert {
    condition     = alltrue([for service in aws_ecs_service.service : service.desired_count == 1])
    error_message = "Every service should run one task once images exist."
  }

  assert {
    condition     = local.environment["user-service"]["DB_URL"] == "jdbc:postgresql://learnify-prod.abc123.ap-south-1.rds.amazonaws.com:5432/learnify?currentSchema=users&sslmode=require"
    error_message = "user-service should use its own schema over TLS: ${local.environment["user-service"]["DB_URL"]}"
  }

  assert {
    condition     = length(distinct([for name, env in local.environment : env["DB_URL"] if name != "gateway"])) == 8
    error_message = "Each of the eight database services needs its own schema."
  }

  assert {
    condition     = !contains(keys(local.environment["gateway"]), "DB_URL") && length(local.secrets["gateway"]) == 0
    error_message = "The gateway has no database and needs no secrets."
  }

  assert {
    condition     = local.environment["course-service"]["RABBITMQ_HOST"] == "b-1234.mq.ap-south-1.on.aws" && local.environment["course-service"]["RABBITMQ_SSL"] == "true"
    error_message = "Services should reach Amazon MQ by host name over AMQPS."
  }

  assert {
    condition     = local.environment["assessment-service"]["S3_PUBLIC_BASE_URL"] == "https://d111111abcdef8.cloudfront.net" && !contains(keys(local.environment["assessment-service"]), "S3_ENDPOINT")
    error_message = "Storage should use AWS S3 and serve public files through CloudFront."
  }

  assert {
    condition     = local.environment["gateway"]["CORS_ALLOWED_ORIGINS"] == "https://d111111abcdef8.cloudfront.net"
    error_message = "Only the app's own origin should be allowed by default."
  }

  assert {
    condition     = local.environment["payment-service"]["PAYMENTS_RETURN_URL_PREFIXES"] == "learnify://,https://d111111abcdef8.cloudfront.net" && local.environment["payment-service"]["PAYMENTS_ALLOW_SIMULATED"] == "true"
    error_message = "Payments should return to the native app or the web app only."
  }

  assert {
    condition     = contains(keys(local.secrets["user-service"]), "JWT_PRIVATE_KEY_PEM") && contains(keys(local.secrets["user-service"]), "BOOTSTRAP_ADMIN_PASSWORD")
    error_message = "user-service needs the signing key and the first admin's password."
  }

  assert {
    condition     = !contains(keys(local.environment["course-service"]), "SPRING_FLYWAY_LOCATIONS") && local.environment["user-service"]["SEED_DEMO_DATA"] == "false"
    error_message = "Demo data must be off unless asked for."
  }

  assert {
    condition     = jsondecode(aws_ecs_task_definition.service["gateway"].container_definitions)[0].image == "123456789012.dkr.ecr.ap-south-1.amazonaws.com/learnify-prod/service:20261221-1200"
    error_message = "Task definitions should run the pushed tag."
  }

  assert {
    condition     = toset(keys(aws_iam_role_policy.task_storage)) == toset(["user-service", "course-service", "assessment-service", "placement-service"])
    error_message = "Only the services that take uploads may use the media bucket."
  }

  assert {
    condition     = alltrue([for name in keys(aws_iam_role_policy.task_storage) : local.environment[name]["S3_BUCKET"] == aws_s3_bucket.media.bucket])
    error_message = "Every service with access to the bucket needs its name."
  }

  assert {
    condition = alltrue([
      for name, service in local.services :
      service.port >= aws_vpc_security_group_ingress_rule.services_from_services.from_port && service.port <= aws_vpc_security_group_ingress_rule.services_from_services.to_port
    ])
    error_message = "The services' security group must let every service port through."
  }

  assert {
    condition     = local.environment["gateway"]["COMMUNICATION_SERVICE_WS_URL"] == "ws://communication-service:8086" && local.environment["gateway"]["TRUSTED_PROXIES"] == "2"
    error_message = "The gateway needs the WebSocket address of live chat, and must look past CloudFront and the load balancer for the client's address."
  }

  assert {
    condition     = aws_vpc_security_group_ingress_rule.alb_http.prefix_list_id == "pl-9aa247f3" && aws_vpc_security_group_ingress_rule.alb_http.cidr_ipv4 == null
    error_message = "The load balancer must admit CloudFront's addresses, and nothing else."
  }
}

run "optional_features_are_off_by_default" {
  assert {
    condition     = local.environment["communication-service"]["EMAIL_PROVIDER"] == "none" && local.environment["communication-service"]["PUSH_ENABLED"] == "false" && local.environment["ai-service"]["AI_PROVIDER"] == "none"
    error_message = "Email, push and the assistant must stay off until they are set up."
  }

  assert {
    condition     = length(aws_iam_role_policy.task_email) == 0 && length(aws_iam_role_policy.task_bedrock) == 0
    error_message = "Services get no permission for features that are off."
  }

  assert {
    condition     = length(local.secrets["payment-service"]) == 2 && length(local.secrets["placement-service"]) == 2 && length(local.secrets["ai-service"]) == 2
    error_message = "Without keys of other companies, services only get the database and broker passwords."
  }
}

run "optional_features_switched_on" {
  variables {
    email_from              = "Learnify <no-reply@example.com>"
    ai_provider             = "bedrock"
    razorpay_webhook_secret = "webhook-secret"
    adzuna_app_id           = "app"
    adzuna_api_key          = "key"
  }

  assert {
    condition     = local.environment["communication-service"]["EMAIL_PROVIDER"] == "ses" && local.environment["communication-service"]["APP_WEB_URL"] == "https://d111111abcdef8.cloudfront.net"
    error_message = "Emails should go out through SES and link to the app."
  }

  assert {
    condition     = jsondecode(aws_iam_role_policy.task_email[0].policy).Statement[0].Condition.StringEquals["ses:FromAddress"] == "no-reply@example.com"
    error_message = "communication-service may only send from the configured address."
  }

  assert {
    condition     = length(aws_iam_role_policy.task_bedrock) == 1
    error_message = "ai-service needs permission to call Claude on Bedrock."
  }

  assert {
    condition     = contains(keys(local.secrets["payment-service"]), "RAZORPAY_WEBHOOK_SECRET") && contains(keys(local.secrets["placement-service"]), "ADZUNA_API_KEY") && !contains(keys(local.secrets["placement-service"]), "RAPIDAPI_KEY")
    error_message = "Services should get exactly the keys that were set."
  }
}

run "anthropic_needs_a_key" {
  command = plan

  variables {
    ai_provider = "anthropic"
  }

  expect_failures = [var.anthropic_api_key]
}

run "sender_must_be_an_address" {
  command = plan

  variables {
    email_from = "Learnify"
  }

  expect_failures = [var.email_from]
}

run "demo_environment" {
  variables {
    image_tag = "20261221-1200"
    demo_data = true
  }

  assert {
    condition     = local.environment["course-service"]["SPRING_FLYWAY_LOCATIONS"] == "classpath:db/migration,classpath:db/demo" && contains(keys(local.secrets["user-service"]), "SEED_DEMO_PASSWORD")
    error_message = "Demo data needs the demo migrations and the demo password."
  }
}

run "custom_domain" {
  variables {
    domain_name     = "learn.example.com"
    certificate_arn = "arn:aws:acm:us-east-1:123456789012:certificate/00000000-0000-0000-0000-000000000000"
  }

  assert {
    condition     = output.app_url == "https://learn.example.com" && local.environment["payment-service"]["PUBLIC_BASE_URL"] == "https://learn.example.com"
    error_message = "A custom domain should become the app's address everywhere."
  }
}

run "razorpay_needs_keys" {
  command = plan

  variables {
    payments_provider = "razorpay"
  }

  expect_failures = [var.razorpay_key_id, var.razorpay_key_secret]
}

run "custom_domain_needs_us_east_1_certificate" {
  command = plan

  variables {
    domain_name     = "learn.example.com"
    certificate_arn = "arn:aws:acm:ap-south-1:123456789012:certificate/00000000-0000-0000-0000-000000000000"
  }

  expect_failures = [var.certificate_arn]
}
