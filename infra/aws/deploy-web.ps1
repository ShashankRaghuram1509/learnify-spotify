<#
.SYNOPSIS
  Builds the web version of the Expo app and publishes it at the stack's address.

.DESCRIPTION
  Needs Node.js, the AWS CLI (signed in) and Terraform, after `terraform apply`. The app is built with
  EXPO_PUBLIC_API_URL set to the stack's address, so the browser calls the API on the same domain.

.EXAMPLE
  .\deploy-web.ps1
#>
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'

function Invoke-Native([string]$What, [scriptblock]$Command) {
    & $Command
    if ($LASTEXITCODE -ne 0) { throw "$What failed (exit code $LASTEXITCODE)" }
}

$mobileDir = (Resolve-Path (Join-Path $PSScriptRoot '..\..\mobile')).Path
$distDir = Join-Path $mobileDir 'dist'

Push-Location $PSScriptRoot
try {
    $appUrl = terraform output -raw app_url
    $bucket = terraform output -raw web_bucket
    $distributionId = terraform output -raw cloudfront_distribution_id
}
finally {
    Pop-Location
}
if (-not $appUrl -or -not $bucket -or -not $distributionId) {
    throw 'Missing Terraform outputs: run terraform apply in this folder first.'
}

$previousApiUrl = $env:EXPO_PUBLIC_API_URL
Push-Location $mobileDir
try {
    if (-not (Test-Path 'node_modules')) {
        Invoke-Native 'npm ci' { npm ci }
    }
    $env:EXPO_PUBLIC_API_URL = $appUrl
    Invoke-Native 'expo export' { npx expo export --platform web --output-dir dist --clear }
}
finally {
    $env:EXPO_PUBLIC_API_URL = $previousApiUrl
    Pop-Location
}

# Bundles and assets carry content hashes in their names, so browsers may keep them for a year;
# index.html is fetched fresh so a new release shows up on the next visit.
Invoke-Native 'upload' { aws s3 sync $distDir "s3://$bucket" --delete --exclude 'index.html' --cache-control 'public,max-age=31536000,immutable' }
Invoke-Native 'upload index.html' { aws s3 cp (Join-Path $distDir 'index.html') "s3://$bucket/index.html" --cache-control 'no-cache' --content-type 'text/html; charset=utf-8' }
Invoke-Native 'CloudFront refresh' { aws cloudfront create-invalidation --distribution-id $distributionId --paths '/index.html' --query 'Invalidation.Id' --output text }

Write-Host "Web app published at $appUrl"
