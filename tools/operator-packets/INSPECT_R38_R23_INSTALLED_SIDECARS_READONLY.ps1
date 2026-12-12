#Requires -Version 5.1
# #2269 / #6846 R38: read-only inventory of the existing R23 sidecar bridge.
# No files are created/changed/deleted; no process, provider, task or database operation is invoked.
[CmdletBinding()]
param([switch]$IncludeSource)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$Base = if (![string]::IsNullOrWhiteSpace($env:ZGMINI_PC_HOME)) {
    [IO.Path]::GetFullPath($env:ZGMINI_PC_HOME)
} else {
    Join-Path $HOME '.zgmini\pc-writer'
}
$Directory = Join-Path $Base 'earnings-risk-provisional-r23'
$ExpectedFiles = @(
    'ZGMINI_EARNINGS_R20_PROVISIONAL_SHADOW_READONLY.mjs',
    'ZGMINI_EARNINGS_R21_OBSERVATION_LEDGER.mjs',
    'ZGMINI_EARNINGS_R22_CHANGE_GATE.mjs'
)
$OutputFiles = @()
$SourceContents = @()

function Read-JsonIfPresent([string]$Path) {
    if (!(Test-Path -LiteralPath $Path -PathType Leaf)) { return $null }
    try {
        $Item = Get-Item -LiteralPath $Path -Force
        if ($Item.Attributes -band [IO.FileAttributes]::ReparsePoint) {
            return [pscustomobject]@{ _readError = 'REPARSE_POINT_BLOCKED' }
        }
        return (Get-Content -LiteralPath $Path -Raw -Encoding UTF8 | ConvertFrom-Json)
    } catch {
        return [pscustomobject]@{ _readError = 'JSON_READ_FAILED' }
    }
}
function Value($Object, [string]$Name, $Default = $null) {
    if ($null -eq $Object) { return $Default }
    $Property = $Object.PSObject.Properties[$Name]
    if ($null -eq $Property) { return $Default }
    return $Property.Value
}
function Pick($Object, [string[]]$Names) {
    if ($null -eq $Object) { return $null }
    $Result = [ordered]@{}
    foreach ($Name in $Names) {
        $Property = $Object.PSObject.Properties[$Name]
        if ($null -ne $Property) { $Result[$Name] = $Property.Value }
    }
    return $Result
}

$ConfigPath = Join-Path $Base 'config.json'
$Config = Read-JsonIfPresent $ConfigPath
$ConfigError = Value $Config '_readError'
if ($null -eq $Config) {
    $ConfigSummary = [ordered]@{ exists = $false }
} elseif ($null -ne $ConfigError) {
    $ConfigSummary = [ordered]@{ exists = $true; parse = [string]$ConfigError }
} else {
    $Source = [string](Value $Config 'source' '')
    $ConfigSummary = [ordered]@{
        exists = $true
        parse = 'OK'
        enabled = Value $Config 'enabled'
        collectionTarget = Value $Config 'collectionTarget'
        source = if ($Source -match '^[a-f0-9]{40}$') { $Source } else { 'INVALID_OR_ABSENT' }
        secrets = 'REDACTED_NOT_READ'
    }
}

$DirExists = Test-Path -LiteralPath $Directory -PathType Container
$DirItem = if ($DirExists) { Get-Item -LiteralPath $Directory -Force } else { $null }
$DirIsReparse = if ($DirItem) { [bool]($DirItem.Attributes -band [IO.FileAttributes]::ReparsePoint) } else { $false }
$DirectorySummary = [ordered]@{
    exists = $DirExists
    path = $Directory
    attributes = if ($DirItem) { [string]$DirItem.Attributes } else { $null }
    isReparsePoint = $DirIsReparse
    enumeration = if (!$DirExists) { 'MISSING' } elseif ($DirIsReparse) { 'BLOCKED_REPARSE_POINT' } else { 'READ_ONLY_TOP_LEVEL' }
}

if ($DirExists -and !$DirIsReparse) {
    $Files = @(Get-ChildItem -LiteralPath $Directory -File -Force)
    foreach ($File in $Files) {
        $IsReparse = [bool]($File.Attributes -band [IO.FileAttributes]::ReparsePoint)
        $Hash = if ($IsReparse) { $null } else { (Get-FileHash -LiteralPath $File.FullName -Algorithm SHA256).Hash.ToLowerInvariant() }
        $OutputFiles += [ordered]@{
            name = $File.Name
            length = $File.Length
            sha256 = $Hash
            lastWriteTimeUtc = $File.LastWriteTimeUtc.ToString('o')
            attributes = [string]$File.Attributes
            isReparsePoint = $IsReparse
        }
        if ($IncludeSource -and !$IsReparse -and $ExpectedFiles -contains $File.Name) {
            $SourceContents += [ordered]@{
                name = $File.Name
                content = Get-Content -LiteralPath $File.FullName -Raw -Encoding UTF8
            }
        }
    }
}

$LockPath = Join-Path $Base 'local-earnings-risk-provisional-r22.lock'
if (Test-Path -LiteralPath $LockPath -PathType Leaf) {
    $LockItem = Get-Item -LiteralPath $LockPath -Force
    $Lock = [ordered]@{
        exists = $true
        length = $LockItem.Length
        lastWriteTimeUtc = $LockItem.LastWriteTimeUtc.ToString('o')
        contents = 'NOT_READ'
        isReparsePoint = [bool]($LockItem.Attributes -band [IO.FileAttributes]::ReparsePoint)
    }
} else {
    $Lock = [ordered]@{ exists = $false }
}

$Cycle = Read-JsonIfPresent (Join-Path $Base 'local-cycle-last-run.json')
$Completed = Read-JsonIfPresent (Join-Path $Base 'local-core-completed-last-run.json')
$AllowedRunFields = @(
    'at','lane','status','coreCycleId','coreCycleStartedAt',
    'coreCheckoutSourceSha','coreProcessPid','coreParentPid',
    'coreNodeCreatedAtMs','coreOriginEvidence','coreOriginCode',
    'publicationExit','collectionExit','collectionStatus'
)
$CycleResearch = Value $Cycle 'researchEarningsRiskProvisionalR23'
$CompletedExecution = Value $Completed 'coreReleaseExecution'
$RunSummary = [ordered]@{
    localCycle = Pick $Cycle $AllowedRunFields
    coreCompleted = Pick $Completed ($AllowedRunFields + @('runId','coreResultLineage'))
    researchEarningsRiskProvisionalR23 = Pick $CycleResearch @('status','pid','reason')
    coreReleaseExecution = Pick $CompletedExecution @('schema','pid','createdAtMs','runId','nativeOriginVerified','launcher')
}
$PresentNames = @($OutputFiles | ForEach-Object { $_.name })
$Missing = @($ExpectedFiles | Where-Object { $_ -notin $PresentNames })

[ordered]@{
    schema = 'ZGMINI_R38_R23_SIDECAR_READONLY_INVENTORY_V1'
    observedAt = [DateTimeOffset]::Now.ToString('o')
    basePath = $Base
    config = $ConfigSummary
    sidecarDirectory = $DirectorySummary
    expectedSidecars = $ExpectedFiles
    missingExpectedSidecars = $Missing
    directoryFiles = $OutputFiles
    r22Lock = $Lock
    recentCoreEvidence = $RunSummary
    sourceContents = if ($IncludeSource) { $SourceContents } else { 'OMITTED_USE_SWITCH_TO_INCLUDE' }
    effects = @{
        filesWritten = 0
        filesDeleted = 0
        tasksStarted = 0
        processesStarted = 0
        providerCalls = 0
        databaseReads = 0
        databaseWrites = 0
        configChanges = 0
        historyChanges = 0
    }
} | ConvertTo-Json -Depth 12
