# The nine services on ECS Fargate. Service Connect gives every service the same name and port as in
# docker-compose.yml (http://course-service:8082 ...), so the services need no AWS-specific code.

resource "aws_ecs_cluster" "this" {
  name = local.name

  setting {
    name  = "containerInsights"
    value = var.enable_container_insights ? "enhanced" : "disabled"
  }
}

resource "aws_service_discovery_http_namespace" "this" {
  name        = "${local.name}.internal"
  description = "Service Connect names of the Learnify services"
}

resource "aws_cloudwatch_log_group" "service" {
  for_each = local.services

  name              = "/ecs/${local.name}/${each.key}"
  retention_in_days = var.log_retention_days
}

locals {
  image_tag = var.image_tag != "" ? var.image_tag : "not-pushed-yet"

  # Settings every service with a database shares (all but the gateway).
  database_env = {
    DB_USERNAME       = aws_db_instance.this.username
    DB_POOL_SIZE      = tostring(var.db_pool_size)
    RABBITMQ_HOST     = local.mq_host
    RABBITMQ_PORT     = "5671"
    RABBITMQ_SSL      = "true"
    RABBITMQ_USERNAME = "learnify"
    JWT_ISSUER        = "learnify"
    JWK_SET_URI       = "http://user-service:8081/.well-known/jwks.json"
  }

  # Without S3_ENDPOINT or keys the services use AWS S3 with their task role.
  storage_env = {
    S3_BUCKET          = aws_s3_bucket.media.bucket
    AWS_REGION         = var.region
    S3_PUBLIC_BASE_URL = local.public_url
  }

  extra_env = {
    gateway = {
      COMMUNICATION_SERVICE_WS_URL = "ws://communication-service:8086"
      CORS_ALLOWED_ORIGINS         = join(",", local.web_origins)
      # CloudFront and the load balancer each add one address to X-Forwarded-For; rate limits use the one before.
      TRUSTED_PROXIES = "2"
    }
    user-service = merge(local.storage_env, {
      BOOTSTRAP_ADMIN_EMAIL = var.admin_email
      SEED_DEMO_DATA        = tostring(var.demo_data)
    })
    course-service = merge(
      local.storage_env,
      var.demo_data ? { SPRING_FLYWAY_LOCATIONS = "classpath:db/migration,classpath:db/demo" } : {},
    )
    enrollment-service = {}
    assessment-service = local.storage_env
    payment-service = {
      PUBLIC_BASE_URL              = local.public_url
      PAYMENTS_PROVIDER            = var.payments_provider
      PAYMENTS_ALLOW_SIMULATED     = tostring(var.payments_provider == "simulated")
      PAYMENTS_RETURN_URL_PREFIXES = join(",", concat(["learnify://"], local.web_origins))
      RAZORPAY_KEY_ID              = var.razorpay_key_id
    }
    communication-service = {
      EMAIL_PROVIDER   = var.email_from != "" ? "ses" : "none"
      EMAIL_FROM       = var.email_from
      SES_REGION       = var.region
      SUPPORT_EMAIL    = var.support_email
      APP_WEB_URL      = local.public_url
      PUSH_ENABLED     = tostring(var.push_enabled)
      MEETING_BASE_URL = var.meeting_base_url
    }
    placement-service = merge(local.storage_env, {
      ADZUNA_APP_ID = var.adzuna_app_id
    })
    ai-service = {
      AI_PROVIDER       = var.ai_provider
      AI_REGION         = var.region
      AI_MODEL          = var.ai_model
      AI_FALLBACK_MODEL = var.ai_fallback_model
      AI_DAILY_LIMIT    = tostring(var.ai_daily_limit)
    }
  }

  # Changes whenever a secret changes, so the services restart with the new values.
  secrets_revision = substr(sha256(join(",", [
    aws_secretsmanager_secret_version.app.version_id,
    aws_secretsmanager_secret_version.admin.version_id,
  ])), 0, 12)

  environment = {
    for name, service in local.services : name => tomap(merge(
      local.service_urls,
      { SECRETS_REVISION = local.secrets_revision },
      service.schema == null ? {} : merge(local.database_env, {
        DB_URL = "jdbc:postgresql://${aws_db_instance.this.address}:${aws_db_instance.this.port}/${aws_db_instance.this.db_name}?currentSchema=${service.schema}&sslmode=require"
      }),
      local.extra_env[name],
    ))
  }

  database_secrets = {
    DB_PASSWORD       = "${aws_secretsmanager_secret.app.arn}:DB_PASSWORD::"
    RABBITMQ_PASSWORD = "${aws_secretsmanager_secret.app.arn}:RABBITMQ_PASSWORD::"
  }

  extra_secrets = {
    gateway = {}
    user-service = merge(
      {
        JWT_PRIVATE_KEY_PEM      = "${aws_secretsmanager_secret.app.arn}:JWT_PRIVATE_KEY_PEM::"
        BOOTSTRAP_ADMIN_PASSWORD = "${aws_secretsmanager_secret.admin.arn}:password::"
      },
      var.demo_data ? { SEED_DEMO_PASSWORD = "${aws_secretsmanager_secret.admin.arn}:demo_password::" } : {},
    )
    course-service        = {}
    enrollment-service    = {}
    assessment-service    = {}
    payment-service       = local.optional_secret_refs["payment-service"]
    communication-service = {}
    placement-service     = local.optional_secret_refs["placement-service"]
    ai-service            = local.optional_secret_refs["ai-service"]
  }

  optional_secret_refs = {
    for service, names in {
      payment-service   = ["RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET"]
      placement-service = ["ADZUNA_API_KEY", "RAPIDAPI_KEY"]
      ai-service        = ["ANTHROPIC_API_KEY"]
      } : service => {
      for name in names : name => "${aws_secretsmanager_secret.app.arn}:${name}::"
      if nonsensitive(local.optional_secrets[name] != "")
    }
  }

  secrets = {
    for name, service in local.services : name => merge(
      service.schema == null ? {} : local.database_secrets,
      local.extra_secrets[name],
    )
  }
}

resource "aws_ecs_task_definition" "service" {
  for_each = local.services

  family                   = "${local.name}-${each.key}"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = var.task_cpu
  memory                   = var.task_memory
  execution_role_arn       = aws_iam_role.execution.arn
  task_role_arn            = aws_iam_role.task[each.key].arn

  runtime_platform {
    operating_system_family = "LINUX"
    cpu_architecture        = var.cpu_architecture
  }

  container_definitions = jsonencode([{
    name      = each.key
    image     = "${aws_ecr_repository.service[each.key].repository_url}:${local.image_tag}"
    essential = true

    portMappings = [{
      name          = "http"
      containerPort = each.value.port
      protocol      = "tcp"
      appProtocol   = "http"
    }]

    environment = [for key, value in local.environment[each.key] : { name = key, value = value }]
    secrets     = [for key, value in local.secrets[each.key] : { name = key, valueFrom = value }]

    # Liveness only: a slow database should not get healthy tasks replaced. The load balancer checks readiness.
    healthCheck = {
      command     = ["CMD-SHELL", "wget -qO- http://localhost:${each.value.port}/actuator/health/liveness > /dev/null || exit 1"]
      interval    = 15
      timeout     = 5
      retries     = 4
      startPeriod = 120
    }

    logConfiguration = {
      logDriver = "awslogs"
      options = {
        awslogs-group         = aws_cloudwatch_log_group.service[each.key].name
        awslogs-region        = var.region
        awslogs-stream-prefix = "ecs"
      }
    }
  }])
}

resource "aws_ecs_service" "service" {
  for_each = local.services

  name                   = each.key
  cluster                = aws_ecs_cluster.this.id
  task_definition        = aws_ecs_task_definition.service[each.key].arn
  desired_count          = var.image_tag == "" ? 0 : var.desired_count
  launch_type            = "FARGATE"
  enable_execute_command = var.enable_execute_command
  propagate_tags         = "SERVICE"

  # Rolling deploys start the new task before stopping the old one, and roll back if it never gets healthy.
  deployment_minimum_healthy_percent = 100
  deployment_maximum_percent         = 200
  health_check_grace_period_seconds  = each.key == "gateway" ? 180 : null

  deployment_circuit_breaker {
    enable   = true
    rollback = true
  }

  network_configuration {
    subnets          = aws_subnet.private[*].id
    security_groups  = [aws_security_group.services.id]
    assign_public_ip = false
  }

  dynamic "load_balancer" {
    for_each = each.key == "gateway" ? [aws_lb_target_group.gateway.arn] : []

    content {
      target_group_arn = load_balancer.value
      container_name   = each.key
      container_port   = each.value.port
    }
  }

  service_connect_configuration {
    enabled   = true
    namespace = aws_service_discovery_http_namespace.this.arn

    # The gateway only calls the others; every other service is also reachable by its name.
    dynamic "service" {
      for_each = each.key == "gateway" ? [] : [each.key]

      content {
        port_name      = "http"
        discovery_name = service.value

        client_alias {
          port     = each.value.port
          dns_name = service.value
        }
      }
    }
  }

  depends_on = [
    aws_lb_listener.http,
    aws_iam_role_policy_attachment.execution,
    aws_iam_role_policy.execution_secrets,
    aws_secretsmanager_secret_version.app,
    aws_secretsmanager_secret_version.admin,
  ]
}
