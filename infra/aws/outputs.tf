output "app_url" {
  description = "The web app, the API (/api) and public media (/public). Build the mobile app with EXPO_PUBLIC_API_URL set to this."
  value       = local.public_url
}

output "cloudfront_domain" {
  description = "Point your domain's CNAME (or Route 53 alias) here when using domain_name."
  value       = aws_cloudfront_distribution.this.domain_name
}

output "cloudfront_distribution_id" {
  description = "Used by deploy-web.ps1 to refresh the web app."
  value       = aws_cloudfront_distribution.this.id
}

output "region" {
  value = var.region
}

output "ecr_registry" {
  description = "Registry that push-images.ps1 logs in to."
  value       = split("/", aws_ecr_repository.service["gateway"].repository_url)[0]
}

output "ecr_repository_prefix" {
  description = "Images are <registry>/<prefix>/<service>:<tag>."
  value       = local.name
}

output "web_bucket" {
  description = "Bucket that deploy-web.ps1 uploads the web app to."
  value       = aws_s3_bucket.web.bucket
}

output "media_bucket" {
  value = aws_s3_bucket.media.bucket
}

output "ecs_cluster" {
  value = aws_ecs_cluster.this.name
}

output "admin_secret" {
  description = "Secrets Manager secret with the first admin's email and password."
  value       = aws_secretsmanager_secret.admin.name
}

output "log_groups" {
  description = "CloudWatch log group per service (aws logs tail <group> --follow)."
  value       = { for name, group in aws_cloudwatch_log_group.service : name => group.name }
}
