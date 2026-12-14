param(
  [Parameter(Mandatory = $true)][string]$Workflow,
  [int]$BaseSeed = 20261203,
  [int]$Count = 4,
  [string]$OutDir = 'E:\projects\games\generated',
  [string]$ComfyOut = $null
)
$ErrorActionPreference = 'Stop'
if (-not $ComfyOut) {
  $ComfyOut = 'D:\' + [char]0x5DE5 + [char]0x4F5C + '\ComfyUI_windows_portable\ComfyUI\output'
}
$wf = Get-Content $Workflow -Raw | ConvertFrom-Json
$seedNodeName = $null
foreach ($p in $wf.prompt.PSObject.Properties) {
  if ($p.Value.class_type -eq 'KSampler') { $seedNodeName = $p.Name; break }
}
if (-not $seedNodeName) { throw 'KSampler node not found in workflow' }
for ($k = 0; $k -lt $Count; $k++) {
  $wf.prompt.$seedNodeName.inputs.seed = [int]($BaseSeed + $k)
  $body = $wf | ConvertTo-Json -Depth 30
  $resp = Invoke-RestMethod -Uri 'http://127.0.0.1:8188/prompt' -Method Post -Body $body -ContentType 'application/json'
  $id = $resp.prompt_id
  Write-Output "PROMPT_ID[$k] $id"
  $done = $false
  for ($i = 0; $i -lt 240; $i++) {
    Start-Sleep -Seconds 5
    try { $h = Invoke-RestMethod -Uri "http://127.0.0.1:8188/history/$id" -TimeoutSec 10 } catch { continue }
    foreach ($pp in $h.PSObject.Properties) {
      if ($pp.Name -eq $id) {
        $entry = $pp.Value
        if ($entry.status.status_str -eq 'error') {
          Write-Output "GEN_ERROR: $($entry.status | ConvertTo-Json -Depth 6 -Compress)"
          $done = $true
          break
        }
        $found = $false
        foreach ($op in $entry.outputs.PSObject.Properties) {
          $out = $op.Value
          if ($out.images) {
            foreach ($img in $out.images) {
              $src = Join-Path $ComfyOut $img.filename
              New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
              $dst = Join-Path $OutDir $img.filename
              Copy-Item $src $dst -Force
              Write-Output "SAVED $dst"
              $found = $true
            }
          }
        }
        if ($found) { $done = $true }
        break
      }
    }
    if ($done) { break }
  }
  if (-not $done) { Write-Output 'TIMEOUT_NO_RESULT' }
}
Write-Output 'BATCH_DONE'
