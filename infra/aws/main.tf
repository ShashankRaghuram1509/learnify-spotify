# Learnify on AWS: the nine Spring Boot services on ECS Fargate behind an internal load balancer, PostgreSQL on
# RDS, RabbitMQ on Amazon MQ, uploads in S3, and one CloudFront distribution that serves the web app (/), the
# API (/api/*) and public media (/public/*) over HTTPS. See README.md in this folder for the steps.

data "aws_availability_zones" "available" {
  state = "available"

  filter {
    name   = "opt-in-status"
    values = ["opt-in-not-required"]
  }
}

# Bucket names are global across AWS accounts.
resource "random_id" "suffix" {
  byte_length = 3
}

locals {
  name = "${var.project}-${var.environment}"
  azs  = length(var.availability_zones) > 0 ? var.availability_zones : slice(data.aws_availability_zones.available.names, 0, var.az_count)

  # The address people use. The web app, the API and public media share it, so the browser app needs no CORS.
  public_url  = var.domain_name != "" ? "https://${var.domain_name}" : "https://${aws_cloudfront_distribution.this.domain_name}"
  web_origins = distinct(concat([local.public_url], var.extra_web_origins))

  # "Learnify <no-reply@example.com>" -> no-reply@example.com
  email_from_address = trimsuffix(element(split("<", var.email_from), length(split("<", var.email_from)) - 1), ">")

  # Ports match docker-compose.yml, so Service Connect names resolve to the same URLs as locally
  # (http://user-service:8081 and so on). Each database service keeps its tables in its own schema of one
  # RDS database; Flyway creates the schema on first start.
  services = {
    gateway               = { port = 8080, schema = null, storage = false }
    user-service          = { port = 8081, schema = "users", storage = true }
    course-service        = { port = 8082, schema = "courses", storage = true }
    enrollment-service    = { port = 8083, schema = "enrollments", storage = false }
    assessment-service    = { port = 8084, schema = "assessments", storage = true }
    payment-service       = { port = 8085, schema = "payments", storage = false }
    communication-service = { port = 8086, schema = "communications", storage = false }
    placement-service     = { port = 8087, schema = "placements", storage = true }
    ai-service            = { port = 8088, schema = "ai", storage = false }
  }

  service_urls = {
    USER_SERVICE_URL          = "http://user-service:8081"
    COURSE_SERVICE_URL        = "http://course-service:8082"
    ENROLLMENT_SERVICE_URL    = "http://enrollment-service:8083"
    ASSESSMENT_SERVICE_URL    = "http://assessment-service:8084"
    PAYMENT_SERVICE_URL       = "http://payment-service:8085"
    COMMUNICATION_SERVICE_URL = "http://communication-service:8086"
    PLACEMENT_SERVICE_URL     = "http://placement-service:8087"
    AI_SERVICE_URL            = "http://ai-service:8088"
  }
}
