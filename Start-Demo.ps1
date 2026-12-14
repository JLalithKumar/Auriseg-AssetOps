# Run from a local development checkout only.
$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    if (!(Test-Path .env)) { throw 'Run .\Start-Database.ps1 before starting the demo.' }
    if (!(Test-Path .env.demo)) {
        $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
        $bytes = New-Object byte[] 16
        try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
        [BitConverter]::ToString($bytes).Replace('-', '') | Set-Content .env.demo -Encoding ascii
    }
    $env:ASSETOPS_DEMO_PASSWORD = (Get-Content .env.demo -Raw).Trim()
    Write-Host 'Demo credentials are in the ignored .env.demo file. Keep this file private.'
    Set-Location backend
    .\mvnw.cmd '-Dspring-boot.run.profiles=demo' spring-boot:run
    if ($LASTEXITCODE) { throw 'Demo startup failed. Inspect the Spring Boot log above.' }
} finally {
    Remove-Item Env:ASSETOPS_DEMO_PASSWORD -ErrorAction SilentlyContinue
    Pop-Location
}
