#Requires -Version 5.1
# #6876 Legacy Core invocation receipt prototype verifier. TEMP-only, no production effects.
[CmdletBinding()]
param()
Set-StrictMode -Version Latest
$ErrorActionPreference='Stop'
$GH='C:\Program Files\GitHub CLI\gh.exe'
$Git='C:\Program Files\Git\cmd\git.exe'
$Node='E:\ZGmini\runtime\node.exe'
$Repo='ansqhd5774-Choi/zgmini'
$Pin='e43c7e58d181f3ed3d9219e3f8e69fa99b3ccbea'
$Temp=Join-Path $env:TEMP ('ZGMINI-6876-LEGACY-RECEIPT-'+[guid]::NewGuid().ToString('N'))
$Files=@(
 @{Path='scripts/pc-writer/core-release-native.mjs';Blob='216d88bcf2760daf21e237b88eab89e4849cc6bb'}
 @{Path='scripts/pc-writer/core-release-native.test.mjs';Blob='3c0eeef68818ca0d825ec86f1131a99bbf51eea3'}
)
$Verified=0
$Syntax=0
$Output=@()
$Exit=99
try {
 foreach($Exe in @($GH,$Git,$Node)){
  if(!(Test-Path -LiteralPath $Exe -PathType Leaf)){throw "REQUIRED_TOOL_MISSING: $Exe"}
 }
 New-Item -ItemType Directory -Path $Temp -Force | Out-Null
 Write-Host '=== 1. FETCH PINNED SOURCE AND VERIFY GIT BLOBS ==='
 foreach($Spec in $Files){
  $Raw=& $GH api "repos/$Repo/contents/$($Spec.Path)?ref=$Pin"
  if($LASTEXITCODE -ne 0){throw "SOURCE_FETCH_FAILED: $($Spec.Path)"}
  $Obj=$Raw | ConvertFrom-Json
  $Dest=Join-Path $Temp ([IO.Path]::GetFileName($Spec.Path))
  [IO.File]::WriteAllBytes($Dest,[Convert]::FromBase64String($Obj.content))
  $Blob=(& $Git hash-object -- $Dest).Trim()
  if($LASTEXITCODE -ne 0 -or $Blob -cne $Spec.Blob -or $Obj.sha -cne $Spec.Blob){
   throw "BLOB_MISMATCH: $($Spec.Path)"
  }
  $Verified++
  Write-Host "PASS $Blob $($Spec.Path)"
 }
 Write-Host '=== 2. NODE SYNTAX ==='
 foreach($Spec in $Files){
  $Dest=Join-Path $Temp ([IO.Path]::GetFileName($Spec.Path))
  & $Node --check $Dest
  if($LASTEXITCODE -ne 0){throw "NODE_SYNTAX_FAILED: $($Spec.Path)"}
  $Syntax++
 }
 & $Node --version
 if($LASTEXITCODE -ne 0){throw 'NODE_VERSION_FAILED'}
 Write-Host '=== 3. LEGACY INVOCATION RECEIPT REGRESSION ==='
 Push-Location $Temp
 try{
  $Output=& $Node --test --test-reporter=tap .\core-release-native.test.mjs 2>&1
  $Exit=$LASTEXITCODE
  $Output | ForEach-Object { Write-Host $_ }
 }finally{Pop-Location}
 $Report=$Output -join [Environment]::NewLine
 $Passed=[regex]::Match($Report,'(?m)^# pass (\d+)\s*$').Groups[1].Value
 $Failed=[regex]::Match($Report,'(?m)^# fail (\d+)\s*$').Groups[1].Value
 $Success=($Exit -eq 0 -and $Passed -eq '29' -and $Failed -eq '0')
 [ordered]@{
  issue=6876
  stage='LEGACY-CORE-INVOCATION-RECEIPT-PROTOTYPE'
  checkedAt=[DateTimeOffset]::Now.ToString('o')
  sourceCommit=$Pin
  verifiedBlobs=$Verified
  expectedBlobs=$Files.Count
  syntaxChecks=$Syntax
  expectedTests=29
  passedTests=$Passed
  failedTests=$Failed
  testExit=$Exit
  productionFilesChanged=0
  taskStarts=0
  databaseWrites=0
  providerCalls=0
  operationalWrites=0
  status=$(if($Success){'PASS'}else{'FAIL'})
 } | ConvertTo-Json -Depth 5
 if(!$Success){throw 'LEGACY_INVOCATION_RECEIPT_TEST_FAILED'}
}catch{
 Write-Error $_
 throw
}finally{
 if(Test-Path -LiteralPath $Temp){
  $ResolvedTemp=[IO.Path]::GetFullPath($Temp)
  $ResolvedRoot=[IO.Path]::GetFullPath($env:TEMP).TrimEnd('\')
  if([IO.Path]::GetDirectoryName($ResolvedTemp) -cne $ResolvedRoot -or
     [IO.Path]::GetFileName($ResolvedTemp) -notmatch '^ZGMINI-6876-LEGACY-RECEIPT-[a-f0-9]{32}$'){
   throw 'TEMP_CLEANUP_SCOPE_INVALID'
  }
  Remove-Item -LiteralPath $ResolvedTemp -Recurse -Force
 }
}
