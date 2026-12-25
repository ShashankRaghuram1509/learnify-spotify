data "aws_iam_policy_document" "ecs_tasks_assume" {
  statement {
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["ecs-tasks.amazonaws.com"]
    }
  }
}

# Used by ECS itself to start tasks: pull images, write logs, read the secrets into environment variables.
resource "aws_iam_role" "execution" {
  name               = "${local.name}-ecs-execution"
  assume_role_policy = data.aws_iam_policy_document.ecs_tasks_assume.json
}

resource "aws_iam_role_policy_attachment" "execution" {
  role       = aws_iam_role.execution.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"
}

resource "aws_iam_role_policy" "execution_secrets" {
  name = "read-learnify-secrets"
  role = aws_iam_role.execution.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = ["secretsmanager:GetSecretValue"]
      Resource = [aws_secretsmanager_secret.app.arn, aws_secretsmanager_secret.admin.arn]
    }]
  })
}

# One role per service for the application code, with only what that service uses: the media bucket for the ones
# that take uploads, SES for communication-service, Claude on Bedrock for ai-service.
resource "aws_iam_role" "task" {
  for_each = local.services

  name               = "${local.name}-${each.key}"
  assume_role_policy = data.aws_iam_policy_document.ecs_tasks_assume.json
}

resource "aws_iam_role_policy" "task_storage" {
  for_each = { for name, service in local.services : name => service if service.storage }

  name = "media-bucket"
  role = aws_iam_role.task[each.key].id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect   = "Allow"
        Action   = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"]
        Resource = "${aws_s3_bucket.media.arn}/*"
      },
      {
        # Without it a missing file reads as 403 instead of 404, which the services rely on.
        Effect   = "Allow"
        Action   = ["s3:ListBucket"]
        Resource = aws_s3_bucket.media.arn
      },
    ]
  })
}

resource "aws_iam_role_policy" "task_email" {
  count = var.email_from != "" ? 1 : 0

  name = "send-email"
  role = aws_iam_role.task["communication-service"].id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = ["ses:SendEmail"]
      Resource = "*"
      Condition = {
        StringEquals = { "ses:FromAddress" = local.email_from_address }
      }
    }]
  })
}

resource "aws_iam_role_policy" "task_bedrock" {
  count = var.ai_provider == "bedrock" ? 1 : 0

  name = "ask-claude"
  role = aws_iam_role.task["ai-service"].id

  # A global inference profile sends a request on to whichever region has room, so the model ARN has no region.
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Action = ["bedrock:InvokeModel", "bedrock:InvokeModelWithResponseStream"]
      Resource = [
        "arn:aws:bedrock:*:*:inference-profile/global.anthropic.*",
        "arn:aws:bedrock:*::foundation-model/anthropic.*",
        "arn:aws:bedrock:::foundation-model/anthropic.*",
      ]
    }]
  })
}

resource "aws_iam_role_policy" "task_execute_command" {
  for_each = var.enable_execute_command ? local.services : {}

  name = "ecs-execute-command"
  role = aws_iam_role.task[each.key].id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Action = [
        "ssmmessages:CreateControlChannel",
        "ssmmessages:CreateDataChannel",
        "ssmmessages:OpenControlChannel",
        "ssmmessages:OpenDataChannel",
      ]
      Resource = "*"
    }]
  })
}
