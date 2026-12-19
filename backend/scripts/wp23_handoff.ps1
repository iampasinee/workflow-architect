function Assert-Wp23PrivatePath {
    param([string]$Path, [System.Security.Principal.SecurityIdentifier]$Sid)
    $item = Get-Item -LiteralPath $Path -Force
    if ($item.Attributes -band [System.IO.FileAttributes]::ReparsePoint) {
        throw 'Credential handoff cannot use a reparse point.'
    }
    $acl = Get-Acl -LiteralPath $Path
    $rules = @($acl.GetAccessRules($true, $true, [System.Security.Principal.SecurityIdentifier]))
    if ($acl.GetOwner([System.Security.Principal.SecurityIdentifier]) -ne $Sid -or !$rules.Count) {
        throw 'Unexpected credential handoff owner or access rules.'
    }
    foreach ($rule in $rules) {
        if ($rule.IdentityReference -ne $Sid -or $rule.AccessControlType -ne 'Allow') {
            throw 'Credential handoff has an unexpected access rule.'
        }
    }
    if ($item.PSIsContainer -and !$acl.AreAccessRulesProtected) {
        throw 'Credential directory inherits unexpected permissions.'
    }
}

function New-Wp23TemporaryPassword {
    $random = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try {
        $buffer = New-Object byte[] 32
        do {
            $random.GetBytes($buffer)
            $candidate = [Convert]::ToBase64String($buffer)
        } until ($candidate -cmatch '[A-Za-z]' -and $candidate -match '[0-9]')
        return $candidate
    } finally {
        $random.Dispose()
    }
}

function Get-Wp23Handoff {
    param([string]$Directory, [string]$Email, [switch]$ExistingOnly)
    $sid = [System.Security.Principal.WindowsIdentity]::GetCurrent().User
    $file = Join-Path $Directory 'initial-admin.json'
    if ($ExistingOnly -and !(Test-Path -LiteralPath $file)) { return }
    if (!(Test-Path -LiteralPath $Directory)) {
        $acl = New-Object System.Security.AccessControl.DirectorySecurity
        $acl.SetOwner($sid)
        $acl.SetAccessRuleProtection($true, $false)
        $rule = New-Object System.Security.AccessControl.FileSystemAccessRule(
            $sid, 'FullControl', 'ContainerInherit,ObjectInherit', 'None', 'Allow'
        )
        $acl.AddAccessRule($rule)
        [System.IO.Directory]::CreateDirectory($Directory, $acl) | Out-Null
    }
    Assert-Wp23PrivatePath $Directory $sid
    if (!(Test-Path -LiteralPath $file)) {
        $prepared = @{ email = $Email; password = New-Wp23TemporaryPassword }
        $bytes = [System.Text.Encoding]::UTF8.GetBytes(($prepared | ConvertTo-Json -Compress))
        $stream = [IO.File]::Open($file, 'CreateNew', 'Write', 'None')
        try {
            $stream.Write($bytes, 0, $bytes.Length)
            $stream.Flush($true)
        } finally { $stream.Dispose() }
    }
    Assert-Wp23PrivatePath $file $sid
    try {
        $json = Get-Content -Raw -Encoding UTF8 -LiteralPath $file
        $data = ConvertFrom-Json $json
    } catch {
        throw 'Prepared handoff is incomplete or invalid. Preserve it for operator review.'
    }
    if ($data.email -cne $Email -or $data.password -cnotmatch '^[A-Za-z0-9+/]{43}=$') {
        throw 'Prepared handoff does not match the authorized identity or expected format.'
    }
    return @{ Path = $file; Payload = $json }
}
