# Invoked only by the existing communication warning delivery path.
# No network, collection, scheduled task, process termination, or state writes.
param(
 [Parameter(Mandatory=$true)][string]$StatePath,
 [Parameter(Mandatory=$true)][ValidatePattern('^[a-f0-9]{64}$')][string]$WindowKey
)
$ErrorActionPreference='Stop'
$mutex=$null
$owned=$false
$timer=$null
$form=$null
try {
 $mutex=[System.Threading.Mutex]::new($false, ('Local\ZGMINI.Communication.'+$WindowKey))
 try {$owned=$mutex.WaitOne(0)} catch [System.Threading.AbandonedMutexException] {$owned=$true}
 if(-not $owned){return}
 Add-Type -AssemblyName System.Windows.Forms
 Add-Type -AssemblyName System.Drawing
 $form=New-Object System.Windows.Forms.Form
 $form.Text='ZGMINI 통신 경고'
 $form.Width=570
 $form.Height=330
 $form.StartPosition='CenterScreen'
 $form.TopMost=$true
 $form.MinimizeBox=$false
 $form.MaximizeBox=$false
 $header=New-Object System.Windows.Forms.Label
 $header.Dock='Top'
 $header.Height=36
 $header.Text='현재 확인된 공급자 통신 장애'
 $header.Padding=[System.Windows.Forms.Padding]::new(12,10,8,0)
 $status=New-Object System.Windows.Forms.TextBox
 $status.Multiline=$true
 $status.ReadOnly=$true
 $status.ScrollBars='Vertical'
 $status.Dock='Fill'
 $status.WordWrap=$true
 $close=New-Object System.Windows.Forms.Button
 $close.Text='확인'
 $close.Dock='Bottom'
 $close.Height=36
 $close.Add_Click({$form.Close()})
 $form.Controls.Add($status)
 $form.Controls.Add($header)
 $form.Controls.Add($close)
 $refresh={
  try{
   $item=Get-Item -LiteralPath $StatePath -ErrorAction Stop
   if($item.PSIsContainer -or $item.Length -gt 8388608 -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)){throw 'STATE_INVALID'}
   $state=Get-Content -LiteralPath $StatePath -Raw -Encoding UTF8 | ConvertFrom-Json
   if($state.communicationVersion -ne 1 -or $null -eq $state.active -or $state.active -isnot [pscustomobject]){throw 'STATE_INVALID'}
   if($null -eq $state.communicationSeen -or $state.communicationSeen -isnot [pscustomobject]){throw 'STATE_INVALID'}
   $rows=@($state.active.PSObject.Properties)
   $failed=@($state.communicationSeen.PSObject.Properties | Where-Object {$_.Value.outcome -eq 'FAILED'})
   if($rows.Count -ne $failed.Count){throw 'STATE_INVALID'}
   foreach($fault in $failed){
    $active=$state.active.PSObject.Properties[$fault.Name]
    if($null -eq $active -or $active.Value.lastSeen -ne $fault.Value.at){throw 'STATE_INVALID'}
   }
   if($rows.Count -eq 0){$form.Close();return}
   $lines=foreach($row in $rows){
    $value=$row.Value
    if($null -eq $value -or [string]::IsNullOrWhiteSpace([string]$value.label) -or [string]::IsNullOrWhiteSpace([string]$value.detail)){throw 'STATE_INVALID'}
    $since=[DateTimeOffset]::FromUnixTimeMilliseconds([long]$value.since).ToLocalTime().ToString('yyyy-MM-dd HH:mm:ss')
    ([string]$value.label+' : '+[string]$value.detail+' · '+$since)
   }
   $header.Text='현재 확인된 공급자 통신 장애 '+$rows.Count+'건'
   $status.Text=($lines -join [Environment]::NewLine)
  }catch{
   $header.Text='현재 상태 확인 불가 — 마지막 확인 내용 보존'
  }
 }
 $timer=New-Object System.Windows.Forms.Timer
 $timer.Interval=2000
 $timer.Add_Tick($refresh)
 $form.Add_Shown({& $refresh; if(-not $form.IsDisposed){$timer.Start()}})
 [void]$form.ShowDialog()
}finally{
 if($null -ne $timer){$timer.Stop();$timer.Dispose()}
 if($null -ne $form){$form.Dispose()}
 if($owned -and $null -ne $mutex){$mutex.ReleaseMutex()}
 if($null -ne $mutex){$mutex.Dispose()}
}
