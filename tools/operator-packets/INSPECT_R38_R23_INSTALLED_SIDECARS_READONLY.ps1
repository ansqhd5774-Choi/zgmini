#Requires -Version 5.1
# #2269 / #6846 R38: read-only inventory of the existing R23 sidecar bridge.
# This packet does not create files, start processes, contact providers, or access databases.
[CmdletBinding()]
param(
    [switch]$IncludeSource
)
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
        return (Get-Content -LiteralPath $Path -Raw -Encoding UTF8 | ConvertFrom-Json)
    } catch {
        return [pscustomobject]@{ _readError = 'JSON_PARSE_FAILED' }
    }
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
$ConfigSummary = if ($null -eq $Config) {
    [ordered]@{ exists = $false }
} elseif ($Config._readError) {
    [ordered]@{ exists = $true; parse = 'FAILED' }
} else {
    $Source = [string]$Config.source
    [ordered]@{
        exists = $true
        parse = 'OK'
        enabled = $Config.enabled
        collectionTarget = $Config.collectionTarget
        source = if ($Source -match '^[a-f0-9]{40}$') { $Source } else { 'INVALID_OR_ABSENT' }
        secrets = 'REDACTED_NOT_READ'
    }
}

$DirExists = Test-Path -LiteralPath $Directory -PathType Container
$DirItem = if ($DirExists) { Get-Item -LiteralPath $Directory -Force } else { $null }
$DirectorySummary = [ordered]@{
    exists = $DirExists
    path = $Directory
    attributes = if ($DirItem) { [string]$DirItem.Attributes } else { $null }
    linkType = if ($DirItem) { $DirItem.LinkType } else { $null }
}

if ($DirExists) {
    $Files = @(Get-ChildItem -LiteralPath $Directory -File -Force)
    foreach ($File in $Files) {
        $Hash = (Get-FileHash -LiteralPath $File.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
        $OutputFiles += [ordered]@{
            name = $File.Name
            length = $File.Length
            sha256 = $Hash
            lastWriteTimeUtc = $File.LastWriteTimeUtc.ToString('o')
            attributes = [string]$File.Attributes
            linkType = $File.LinkType
        }
        if ($IncludeSource -and $ExpectedFiles -contains $File.Name) {
            $SourceContents += [ordered]@{
                name = $File.Name
                content = Get-Content -LiteralPath $File.FullName -Raw -Encoding UTF8
            }
        }
    }
}

$LockPath = Join-Path $Base 'local-earnings-risk-provisional-r22.lock'
$Lock = if (Test-Path -LiteralPath $LockPath -PathType Leaf) {
    $Item = Get-Item -LiteralPath $LockPath -Force
    [ordered]@{
        exists = $true
        length = $Item.Length
        lastWriteTimeUtc = $Item.LastWriteTimeUtc.ToString('o')
        contents = 'NOT_READ'
    }
} else {
    [ordered]@{ exists = $false }
}

$Cycle = Read-JsonIfPresent (Join-Path $Base 'local-cycle-last-run.json')
$Completed = Read-JsonIfPresent (Join-Path $Base 'local-core-completed-last-run.json')
$AllowedRunFields = @(
    'at','lane','status','coreCycleId','coreCycleStartedAt',
    'coreCheckoutSourceSha','coreProcessPid','coreParentPid',
    'coreNodeCreatedAtMs','coreOriginEvidence','coreOriginCode',
    'publicationExit','collectionExit','collectionStatus'
)
$RunSummary = [ordered]@{
    localCycle = Pick $Cycle $AllowedRunFields
    coreCompleted = Pick $Completed ($AllowedRunFields + @('runId','coreResultLineage'))
    researchEarningsRiskProvisionalR23 = Pick $Cycle.researchEarningsRiskProvisionalR23 @('status','pid','reason')
    coreReleaseExecution = Pick $Completed.coreReleaseExecution @('schema','pid','createdAtMs','runId','nativeOriginVerified','launcher')
}
$Missing = @($ExpectedFiles | Where-Object { $_ -notin @($OutputFiles | ForEach-Object { $_.name }) })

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
