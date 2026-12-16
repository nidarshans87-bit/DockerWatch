
$ErrorActionPreference = "Stop"

Set-Location $PSScriptRoot

Write-Host "Starting DockerWatch Deployment..."

if (!(Test-Path alerts.log)) {
    New-Item alerts.log -ItemType File
}

docker pull nidarshans/dockerwatch:latest

if ($LASTEXITCODE -ne 0) {
    throw "Docker image download failed"
}

$existing = docker ps -aq --filter "name=^/dockerwatch-app$"

if ($existing) {
    docker rm -f dockerwatch-app
}

docker run -d `
    --name dockerwatch-app `
    --restart unless-stopped `
    -p 127.0.0.1:5002:5001 `
    -v /var/run/docker.sock:/var/run/docker.sock `
    -v "${PWD}/alerts.log:/app/alerts.log:ro" `
    nidarshans/dockerwatch:latest

if ($LASTEXITCODE -ne 0) {
    throw "Deployment failed"
}

Write-Host "DockerWatch deployed successfully!"
Write-Host "Dashboard: http://localhost:5002"

docker ps --filter "name=dockerwatch-app"
