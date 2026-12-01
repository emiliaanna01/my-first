# Installs the video kit's skills and MCP connectors into OpenCode on Windows (PowerShell).
#   .\install-opencode.ps1            skills for every project
#   MCP config shape follows your OpenCode version (1.x: mcp.<name>, 2.x: mcp.servers.<name>); force with -V1 or -V2
# The Python/npm toolchain needs bash: run toolchain\setup.sh and toolchain\motion\setup.sh in WSL or Git Bash.
param([switch]$V1, [switch]$V2, [switch]$NoMcp)
$ErrorActionPreference = "Stop"
$kit  = $PSScriptRoot
$base = Join-Path $HOME ".config\opencode"
$dest = Join-Path $base "skills"
New-Item -ItemType Directory -Force -Path $dest | Out-Null
Copy-Item -Recurse -Force (Join-Path $kit "skills\*") $dest
if (-not (Test-Path (Join-Path $dest "video-shotcraft"))) {
  git clone -q --depth 1 https://github.com/Vincentwei1021/video-shotcraft (Join-Path $dest "video-shotcraft")
}
Write-Host "skills: $((Get-ChildItem $dest -Directory).Count) in $dest"

if (-not $NoMcp) {
  $cfgPath = Join-Path $base "opencode.json"
  $cfg = if (Test-Path $cfgPath) { Get-Content $cfgPath -Raw | ConvertFrom-Json -AsHashtable } else { @{ '$schema' = "https://opencode.ai/config.json" } }
  $servers = Get-Content (Join-Path $kit "opencode\mcp-servers.json") -Raw | ConvertFrom-Json -AsHashtable
  if (-not $cfg.ContainsKey("mcp")) { $cfg["mcp"] = @{} }
  if (-not $V1 -and -not $V2) {
    $ver = (& opencode --version 2>$null) -as [string]
    $V1 = -not ($ver -match '^\s*([2-9]|\d{2,})\.')
  }
  if ($V1) { $target = $cfg["mcp"] } else { if (-not $cfg["mcp"].ContainsKey("servers")) { $cfg["mcp"]["servers"] = @{} }; $target = $cfg["mcp"]["servers"] }
  foreach ($k in $servers.Keys) { if (-not $target.ContainsKey($k)) { $target[$k] = $servers[$k] } }
  $cfg | ConvertTo-Json -Depth 20 | Set-Content -Encoding utf8 $cfgPath
  Write-Host "mcp: elevenlabs, heygen, higgsfield, figma added to $cfgPath. Sign in with: opencode mcp auth <name>"
}
Write-Host "Done. Restart OpenCode."
