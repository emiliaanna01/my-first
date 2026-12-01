#!/bin/bash
# Installs the video kit into OpenCode (Linux, macOS, Windows Git Bash / WSL).
#   bash install-opencode.sh                  skills for every project (~/.config/opencode/skills)
#   bash install-opencode.sh --project DIR    skills into DIR/.opencode/skills, config into DIR/opencode.json
#   --no-tools   skip the Python/npm toolchain      --no-mcp   don't add the MCP connectors
#   MCP config shape follows your OpenCode version: 1.x -> mcp.<name>, 2.x -> mcp.servers.<name> (force with --v1 / --v2)
set -euo pipefail
KIT="$(cd "$(dirname "$0")" && pwd)"
DEST=~/.config/opencode/skills; CFG=~/.config/opencode/opencode.json; TOOLS=1; MCP=1; SHAPE=""
while [ $# -gt 0 ]; do case "$1" in
  --project) D="$(cd "$2" && pwd)"; DEST="$D/.opencode/skills"; CFG="$D/opencode.json"; shift 2 ;;
  --no-tools) TOOLS=0; shift ;; --no-mcp) MCP=0; shift ;; --v1) SHAPE=v1; shift ;; --v2) SHAPE=v2; shift ;;
  *) echo "unknown option $1"; exit 1 ;; esac; done

mkdir -p "$DEST"; cp -R "$KIT"/skills/* "$DEST"/
# video-shotcraft is 57 MB (demo videos), so it is cloned instead of shipped in the kit
[ -d "$DEST/video-shotcraft" ] || git clone -q --depth 1 https://github.com/Vincentwei1021/video-shotcraft "$DEST/video-shotcraft" \
  || echo "could not clone video-shotcraft (optional)"
echo "skills: $(ls "$DEST" | wc -l | tr -d ' ') in $DEST"

if [ $MCP = 1 ]; then
  if [ -z "$SHAPE" ]; then
    major="$(opencode --version 2>/dev/null | grep -oE '[0-9]+' | head -1 || true)"
    if [ "${major:-1}" -ge 2 ]; then SHAPE=v2; else SHAPE=v1; fi
  fi
  mkdir -p "$(dirname "$CFG")"
  python3 - "$CFG" "$KIT/opencode/mcp-servers.json" "$SHAPE" <<'PY'
import json, os, sys
cfg, src, shape = sys.argv[1:]
c = json.load(open(cfg)) if os.path.exists(cfg) else {"$schema": "https://opencode.ai/config.json"}
servers = json.load(open(src))
m = c.setdefault("mcp", {})
target = m.setdefault("servers", {}) if shape == "v2" else m
for k, v in servers.items(): target.setdefault(k, v)
json.dump(c, open(cfg, "w"), indent=2); print(f"mcp ({shape}): {', '.join(servers)} added to {cfg}")
PY
  echo "sign in to each with:  opencode mcp auth <name>"
fi

if [ $TOOLS = 1 ]; then
  bash "$KIT/toolchain/setup.sh"
  bash "$KIT/toolchain/motion/setup.sh"
fi
echo "Done. Restart OpenCode so it picks up the skills."
