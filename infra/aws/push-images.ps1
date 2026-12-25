<#
.SYNOPSIS
  Builds the nine Learnify service images and pushes them to the ECR repositories that Terraform created.

.DESCRIPTION
  Run after the first `terraform apply`. Needs Docker Desktop, the AWS CLI (signed in) and Terraform.
  It prints the tag at the end; to deploy it, set image_tag = "<tag>" in terraform.tfvars and run terraform apply.

.EXAMPLE
  .\push-images.ps1

.EXAMPLE
  .\push-images.ps1 -Tag v1.0.0 -Services user-service, course-service
#>
[CmdletBinding()]
param(
    # ECR tags are immutable, so each build needs a new tag. The default is the date and time, e.g. 20261221-1430.
    [string]$Tag = (Get-Date -Format 'yyyyMMdd-HHmm'),

    [string[]]$Services = @('gateway', 'user-service', 'course-service', 'enrollment-service', 'assessment-service',
        'payment-service', 'communication-service', 'placement-service', 'ai-service'),

    # Use linux/arm64 when the stack runs on Graviton (cpu_architecture = "ARM64").
    [string]$Platform = 'linux/amd64'
)

$ErrorActionPreference = 'Stop'

function Invoke-Native([string]$What, [scriptblock]$Command) {
    & $Command
    if ($LASTEXITCODE -ne 0) { throw "$What failed (exit code $LASTEXITCODE)" }
}

$backendDir = (Resolve-Path (Join-Path $PSScriptRoot '..\..\backend')).Path

Push-Location $PSScriptRoot
try {
    $region = terraform output -raw region
    $registry = terraform output -raw ecr_registry
    $prefix = terraform output -raw ecr_repository_prefix
}
finally {
    Pop-Location
}
if (-not $registry -or -not $prefix) {
    throw 'No ECR registry in the Terraform outputs: run terraform apply in this folder first.'
}

Write-Host "Signing in to $registry"
Invoke-Native 'docker login' { aws ecr get-login-password --region $region | docker login --username AWS --password-stdin $registry }

foreach ($service in $Services) {
    $image = "$registry/$prefix/${service}:$Tag"
    Write-Host "==> $image"
    Invoke-Native "docker build ($service)" { docker build --platform $Platform --build-arg "SERVICE=$service" --tag $image $backendDir }
    Invoke-Native "docker push ($service)" { docker push $image }
}

Write-Host ''
Write-Host "Pushed tag $Tag. To start or update the services, set this in terraform.tfvars and run terraform apply:"
Write-Host "  image_tag = `"$Tag`""
