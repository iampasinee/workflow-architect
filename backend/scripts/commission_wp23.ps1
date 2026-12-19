# Run from an authorized Windows user profile using Windows PowerShell 5.1.
param(
    [Parameter(Mandatory = $true)][string]$Email,
    [Parameter(Mandatory = $true)][string]$VerifiedImageId
)
$ErrorActionPreference = 'Stop'
$OutputEncoding = New-Object System.Text.UTF8Encoding($false)
. "$PSScriptRoot/wp23_handoff.ps1"
$emailNormalized = $Email.Trim().ToLowerInvariant()
if ($emailNormalized.Length -gt 254 -or $emailNormalized -notmatch '^[^@\s\x00-\x1f]+@itm\.kmutnb\.ac\.th$') {
    throw 'Supply the explicitly authorized full institutional email.'
}
if ($VerifiedImageId -cnotmatch '^sha256:[a-f0-9]{64}$') { throw 'Invalid verified image ID.' }
$tag = 'securelab-wp23-commission:24bc91e7'
$actualImageId = docker --context desktop-linux image inspect --format '{{.Id}}' $tag
if ($LASTEXITCODE -or $actualImageId -cne $VerifiedImageId) { throw 'Commissioning image mismatch.' }

$project = 'securelab-wp23-app-24bc91e7'
$database = 'securelab_v6_clean_24bc91e7'
$namespace = Join-Path $env:TEMP 'securelab-wp23-24bc91e7'
$root = (Resolve-Path "$PSScriptRoot/../..").Path
$config = @('--context', 'desktop-linux', 'compose', '-p', $project,
    '--env-file', "$namespace/app.env", '-f', "$root/backend/compose.yaml",
    '-f', "$root/backend/compose.wp23.yaml")
$previousImage = $env:WP23_OPERATOR_IMAGE
$env:WP23_OPERATOR_IMAGE = $tag
try {
    $topology = docker @config config --format json | Out-String | ConvertFrom-Json
    if ($LASTEXITCODE -or $topology.name -ne $project -or
        $topology.volumes.pgdata.name -ne "${project}_pgdata" -or !$topology.networks.database.internal -or
        $topology.services.db.environment.POSTGRES_DB -ne $database -or $topology.services.db.ports -or
        $topology.services.migrate.environment.SECURELAB_ENVIRONMENT -ne 'wp23-app' -or
        $topology.services.migrate.environment.SECURELAB_DATABASE_HOST -ne 'db' -or
        $topology.services.migrate.environment.SECURELAB_DATABASE_PORT -ne '5432' -or
        $topology.services.api.ports[0].host_ip -ne '127.0.0.1' -or
        $topology.services.api.ports[0].published -ne '28083' -or
        $topology.services.migrate.image -ne $tag) {
        throw 'WP23 app configuration differs from the approved target.'
    }
    $containerId = docker @config ps -q db
    if ($LASTEXITCODE -or !$containerId) { throw 'Expected app database is stopped.' }
    $mounts = docker --context desktop-linux inspect --format '{{json .Mounts}}' $containerId | ConvertFrom-Json
    $binding = $mounts | Where-Object Destination -eq '/var/lib/postgresql/data'
    if ($LASTEXITCODE -or $binding.Name -ne "${project}_pgdata") { throw 'Database volume mismatch.' }
    $dbContainer = docker --context desktop-linux inspect --format '{{json .HostConfig.PortBindings}}' $containerId
    if ($LASTEXITCODE -or $dbContainer -notin @('{}', 'null')) { throw 'Unexpected DB publication.' }

    $invocation = $config + @('run','--rm','--no-deps','--pull','never','-T',
        'migrate','python','-m','app.wp23_cli')
    $state = docker @invocation commissioning-status | Out-String | ConvertFrom-Json
    if ($LASTEXITCODE -or !$state.references_verified -or !$state.audit_verified -or
        $state.revision -ne '0002_wp23') { throw 'Database checks failed before credential preparation.' }

    $directory = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'SecureLab-WP23-24bc91e7'
    $handoff = Get-Wp23Handoff -Directory $directory -Email $emailNormalized -ExistingOnly:$state.bootstrapped
    if (!$handoff) {
        [ordered]@{ status = 'ALREADY_INITIALIZED'; before = $state; after = $state } | ConvertTo-Json -Depth 8
        return
    }
    # The already-durable, owner-only file remains available if Docker or PostgreSQL disconnects.
    $result = $handoff.Payload | docker @invocation bootstrap-automated | Out-String | ConvertFrom-Json
    if ($LASTEXITCODE -or !$result.bootstrapped -or !$result.handoff_matches) {
        throw "Commissioning or credential reconciliation failed. Protected handoff retained at $($handoff.Path)."
    }
    $after = docker @invocation commissioning-status | Out-String | ConvertFrom-Json
    if ($LASTEXITCODE -or !$after.bootstrapped -or !$after.audit_verified) {
        throw "Final read-back failed. Protected handoff retained at $($handoff.Path)."
    }
    [ordered]@{
        status = $result.status
        correlationId = $result.correlationId
        handoff = $handoff.Path
        before = $state
        after = $after
    } | ConvertTo-Json -Depth 8
} finally {
    $env:WP23_OPERATOR_IMAGE = $previousImage
}
