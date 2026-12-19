# Starts an existing migrated stack without running migrations.
param([ValidateSet('WP24', 'WP25', 'WP26')][string]$Release = 'WP24')

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$project = 'securelab-wp23-app-24bc91e7'
$database = 'securelab_v6_clean_24bc91e7'
$frontend = 'http://127.0.0.1:3001'
$backend = 'http://127.0.0.1:28083'
$localState = Join-Path $env:TEMP 'securelab-wp23-24bc91e7'
$docker = @('--context', 'desktop-linux')

function Read-DockerJson([string[]]$Arguments, [string]$Failure) {
    $result = docker @docker @Arguments
    if ($LASTEXITCODE -or !$result) { throw $Failure }
    return ($result | Out-String | ConvertFrom-Json)
}

function Get-HttpJson([string]$Url) {
    $response = curl.exe --noproxy '*' --silent --max-time 3 -w '\n%{http_code}' $Url
    if ($LASTEXITCODE -or !$response) { return $null }
    try {
        $rows = @($response)
        return [pscustomobject]@{
            Status = [int]$rows[-1]
            Body = ($rows | Select-Object -SkipLast 1 | Out-String | ConvertFrom-Json)
        }
    } catch { return $null }
}

function Test-LoginProxy {
    $status = curl.exe --noproxy '*' --silent --max-time 3 -o NUL -w '%{http_code}' "$frontend/"
    if ($LASTEXITCODE -or $status -ne '200') { return $false }
    $response = Get-HttpJson "$frontend/api/v1/auth/session"
    if (!$response -or $response.Status -ne 401 -or $response.Body.code -ne 'AUTH_REQUIRED') {
        return $false
    }
    if ($Release -in @('WP25', 'WP26')) {
        $academic = Get-HttpJson "$frontend/api/v1/academic/faculties"
        if (!$academic -or $academic.Status -ne 401 -or $academic.Body.code -ne 'AUTH_REQUIRED') { return $false }
    }
    if ($Release -eq 'WP26') {
        $students = Get-HttpJson "$frontend/api/v1/students"
        return $students -and $students.Status -eq 401 -and $students.Body.code -eq 'AUTH_REQUIRED'
    }
    return $true
}

function Wait-For([scriptblock]$Check, [string]$Failure) {
    $timer = [Diagnostics.Stopwatch]::StartNew()
    do {
        if (& $Check) { return }
        Start-Sleep -Milliseconds 500
    } while ($timer.Elapsed.TotalSeconds -lt 40)
    throw $Failure
}

$oldOrigin = $env:WP24_AUTH_ORIGIN
$oldTarget = $env:SECURELAB_DEV_API
$oldImage = $env:WP25_IMAGE
$oldLifecycleImage = $env:WP26_IMAGE
$mutex = [Threading.Mutex]::new($false, 'Local\SecureLabWp24Startup')
$locked = $false
Push-Location $root
try {
    try { $locked = $mutex.WaitOne(0) }
    catch [Threading.AbandonedMutexException] { $locked = $true }
    if (!$locked) { throw 'A SecureLab WP24 startup is already running.' }
    docker @docker version --format '{{.Server.Version}}' | Out-Null
    if ($LASTEXITCODE) { throw 'Docker desktop-linux is unavailable. Start Docker Desktop and retry.' }

    $env:WP24_AUTH_ORIGIN = $frontend
    $manifest = Join-Path $localState 'app.env'
    if (!(Test-Path -LiteralPath $manifest -PathType Leaf)) { throw 'The approved WP24 app.env is missing.' }
    $compose = @('compose', '-p', $project, '--env-file', $manifest,
        '-f', 'backend/compose.yaml', '-f', 'backend/compose.wp23.yaml', '-f', 'backend/compose.wp24.yaml')
    $provenanceFile = 'docs/verification/wp24/image-provenance.json'
    $revision = '0003_wp24'
    if ($Release -in @('WP25', 'WP26')) {
        $env:WP25_IMAGE = 'securelab-wp25-academic:24bc91e7'
        $compose += @('-f', 'backend/compose.wp25.yaml')
        $provenanceFile = 'docs/verification/v7/wp25-image-provenance.json'
        $revision = '0004_wp25'
    }
    if ($Release -eq 'WP26') {
        $env:WP26_IMAGE = 'securelab-wp26-lifecycle:24bc91e7'
        $compose += @('-f', 'backend/compose.wp26.yaml')
        $provenanceFile = 'docs/verification/v7/wp26-image-provenance.json'
        $revision = '0006_wp26_lifecycle'
    }
    $config = Read-DockerJson ($compose + @('config','--format','json')) "Cannot load $Release Compose."
    $apiPort = $config.services.api.ports[0]
    if ($config.name -ne $project -or $config.services.db.environment.POSTGRES_DB -ne $database -or
        !$config.networks.database.internal -or $config.services.db.ports -or
        $config.volumes.pgdata.name -ne "${project}_pgdata" -or
        $apiPort.host_ip -ne '127.0.0.1' -or $apiPort.published -ne '28083' -or
        $config.services.api.environment.SECURELAB_ENVIRONMENT -ne 'wp23-app' -or
        $config.services.api.environment.SECURELAB_DATABASE_HOST -ne 'db' -or
        $config.services.api.environment.SECURELAB_AUTH_ORIGIN -ne $frontend) {
        throw 'The Compose configuration differs from the approved app target.'
    }
    if (!(Test-Path -LiteralPath $config.secrets.wp24_auth_key.file -PathType Leaf)) {
        throw 'The approved WP24 runtime auth key file is missing.'
    }
    if ($Release -eq 'WP26' -and ($config.services.api.environment.SECURELAB_LIFECYCLE_ENABLED -cne 'true' -or
        $config.services.api.environment.SECURELAB_MASTERS_ENABLED -cne 'true')) {
        throw 'The approved WP26 feature configuration differs.'
    }

    $containers = @{}
    foreach ($service in @('db','api')) {
        $id = @(docker @docker @compose ps -a -q $service)
        if ($LASTEXITCODE -or $id.Count -ne 1) {
            throw "Expected one existing WP24 $service container. Check the approved installation."
        }
        $inspect = Read-DockerJson @('inspect', $id[0]) "Cannot inspect WP24 $service."
        if ($inspect.Config.Labels.'com.docker.compose.project' -ne $project -or
            $inspect.Config.Labels.'com.docker.compose.service' -ne $service -or
            !$inspect.NetworkSettings.Networks."${project}_database") {
            throw "Unexpected WP24 $service container identity or network."
        }
        $containers[$service] = $inspect
    }
    $db = $containers['db']
    $dbMount = @($db.Mounts | Where-Object Destination -eq '/var/lib/postgresql/data')
    $databaseBindings = $db.HostConfig.PortBindings
    if ($dbMount.Count -ne 1 -or $dbMount[0].Name -ne "${project}_pgdata" -or
        ($databaseBindings -and @($databaseBindings.PSObject.Properties).Count -gt 0) -or
        $db.Config.Env -notcontains "POSTGRES_DB=$database") {
        throw 'The existing database container mount, identity or host ports differ from WP24.'
    }
    $api = $containers['api']
    $bindings = @($api.HostConfig.PortBindings.'8000/tcp')
    $provenance = Get-Content -Raw -LiteralPath $provenanceFile | ConvertFrom-Json
    if ($api.Image -ne $provenance.image -or $bindings.Count -ne 1 -or
        $bindings[0].HostIp -ne '127.0.0.1' -or $bindings[0].HostPort -ne '28083' -or
        $api.Config.Env -notcontains "SECURELAB_AUTH_ORIGIN=$frontend" -or
        $api.Config.Env -notcontains 'SECURELAB_ENVIRONMENT=wp23-app' -or
        $api.Config.Env -notcontains 'SECURELAB_DATABASE_HOST=db' -or
        $api.Config.Env -notcontains 'SECURELAB_DATABASE_PORT=5432' -or
        $api.Config.Env -notcontains 'SECURELAB_AUTH_KEY_FILE=/run/secrets/wp24_auth_key') {
        throw "The API image, binding or origin differs from the verified $Release runtime."
    }

    if (!$db.State.Running) {
        docker @docker start $db.Id | Out-Null
        if ($LASTEXITCODE) { throw 'Cannot start the approved PostgreSQL container.' }
    }
    Wait-For {
        (docker @docker inspect --format '{{.State.Health.Status}}' $db.Id) -eq 'healthy'
    } 'PostgreSQL did not become healthy. Inspect the approved app DB logs.'
    if ($Release -in @('WP25', 'WP26')) {
        $migrationImage = docker @docker image inspect --format '{{.Id}}' $config.services.migrate.image
        if ($LASTEXITCODE -or $migrationImage -ne $provenance.image) {
            throw "The local migration image differs from the verified $Release image."
        }
        $observedRevision = docker @docker @compose run --rm --no-deps --pull never -T migrate alembic current
        if ($LASTEXITCODE -or !($observedRevision -match "^$revision(\s|$)")) {
            throw "The approved database does not have revision $revision."
        }
    }
    if (!$api.State.Running) {
        docker @docker start $api.Id | Out-Null
        if ($LASTEXITCODE) { throw 'Cannot start the approved WP24 API container.' }
    }
    Wait-For {
        $live = Get-HttpJson "$backend/health/live"
        $ready = Get-HttpJson "$backend/health/ready"
        $live -and $live.Status -eq 200 -and $live.Body.status -eq 'ok' -and
            $ready -and $ready.Status -eq 200 -and $ready.Body.status -eq 'ready'
    } 'The approved API did not become ready. Inspect the WP24 API logs.'
    $response = Get-HttpJson "$backend/api/v1/auth/session"
    if (!$response -or $response.Status -ne 401 -or $response.Body.code -ne 'AUTH_REQUIRED') {
        throw 'The WP24 session route did not return AUTH_REQUIRED.'
    }

    $listener = Get-NetTCPConnection -LocalPort 3001 -State Listen -ErrorAction SilentlyContinue
    if (!$listener) {
        if (!(Test-Path -LiteralPath 'node_modules/vite/bin/vite.js')) {
            throw 'Vite is missing from node_modules. Run npm.cmd ci from the repository root.'
        }
        $env:SECURELAB_DEV_API = $backend
        $launch = @{
            FilePath = $env:ComSpec
            ArgumentList = @('/d', '/c', 'npm.cmd run dev:real')
            WorkingDirectory = $root
            WindowStyle = 'Hidden'
            RedirectStandardOutput = (Join-Path $localState 'wp24-real-vite.out.log')
            RedirectStandardError = (Join-Path $localState 'wp24-real-vite.err.log')
            PassThru = $true
        }
        $null = Start-Process @launch
        Wait-For { Test-LoginProxy } "Vite did not serve the WP24 login proxy. See $localState\wp24-real-vite.err.log."
    } elseif (!(Test-LoginProxy)) {
        throw 'The port 3001 listener did not pass the WP24 proxy check. Inspect it before retrying.'
    }
    Write-Output "SecureLab $Release ready at $frontend/ (API healthy, anonymous proxy 401 AUTH_REQUIRED)."
} finally {
    $env:WP24_AUTH_ORIGIN = $oldOrigin
    $env:SECURELAB_DEV_API = $oldTarget
    $env:WP25_IMAGE = $oldImage
    $env:WP26_IMAGE = $oldLifecycleImage
    Pop-Location
    if ($locked) { $mutex.ReleaseMutex() }
    $mutex.Dispose()
}
