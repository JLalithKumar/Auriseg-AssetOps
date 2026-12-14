$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    if (!(Test-Path .env)) {
        $bytes = New-Object byte[] 32
        $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
        try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
        $password = [BitConverter]::ToString($bytes).Replace('-', '')
        (Get-Content .env.example) -replace '^POSTGRES_PASSWORD=$', "POSTGRES_PASSWORD=$password" |
            Set-Content .env -Encoding ascii
    }
    docker compose config --quiet
    if ($LASTEXITCODE) { throw 'Invalid Compose configuration. Check .env.' }
    docker compose up -d --wait --wait-timeout 120 db
    if ($LASTEXITCODE) { throw 'Check Docker Desktop, image availability, port and docker compose logs db.' }
    docker compose ps
    $probe = 'PGPASSWORD="$POSTGRES_PASSWORD" psql -X -h 127.0.0.1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1'
    @"
SELECT current_database(), current_user, version();
BEGIN;
CREATE TEMP TABLE probe (id integer PRIMARY KEY, label text);
INSERT INTO probe VALUES (1, 'connected');
UPDATE probe SET label = 'verified' WHERE id = 1;
SELECT * FROM probe;
DELETE FROM probe WHERE id = 1;
ROLLBACK;
"@ | docker compose exec -T db sh -ec $probe
    if ($LASTEXITCODE) { throw 'Database login or SQL test failed.' }
    $mapping = docker compose port db 5432
    if ($LASTEXITCODE -or $mapping -notmatch '^127\.0\.0\.1:(\d+)$') { throw 'Unexpected port mapping.' }
    $client = [Net.Sockets.TcpClient]::new()
    try { $client.Connect('127.0.0.1', [int]$Matches[1]) } finally { $client.Dispose() }
    Write-Host "Database checks passed. Host endpoint $mapping"
} finally {
    Pop-Location
}
