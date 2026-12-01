#!/bin/bash
# Video kit installer (Linux, macOS, Windows Git Bash / WSL, Claude Code cloud).
#   bash install.sh                 skills for every project (~/.claude/skills) + plugins + toolchain
#   bash install.sh --project DIR   skills committed into DIR/.claude/skills + cloud startup hook
#   add --no-tools to skip the Python/npm toolchain (skills and plugins only)
set -euo pipefail
KIT="$(cd "$(dirname "$0")" && pwd)"
MODE=user; DIR=""; TOOLS=1
while [ $# -gt 0 ]; do case "$1" in
  --project) MODE=project; DIR="$(cd "$2" && pwd)"; shift 2 ;;
  --no-tools) TOOLS=0; shift ;;
  *) echo "unknown option $1"; exit 1 ;; esac; done

if [ $MODE = user ]; then DEST=~/.claude/skills; else DEST="$DIR/.claude/skills"; fi
mkdir -p "$DEST"; cp -R "$KIT"/skills/* "$DEST"/
echo "skills: $(ls "$KIT/skills" | wc -l | tr -d ' ') copied to $DEST"

if [ $MODE = project ]; then
  # keep the kit inside the project so cloud sessions can rebuild from it, and register the startup hook
  [ "$KIT" = "$DIR/video-kit" ] || { rm -rf "$DIR/video-kit"; cp -R "$KIT" "$DIR/video-kit"; }
  python3 - "$DIR/.claude/settings.json" <<'PY'
import json, os, sys
p = sys.argv[1]; s = json.load(open(p)) if os.path.exists(p) else {}
hook = {"type": "command", "command": "$CLAUDE_PROJECT_DIR/video-kit/hooks/session-start.sh"}
ss = s.setdefault("hooks", {}).setdefault("SessionStart", [])
if not any(hook in e.get("hooks", []) for e in ss): ss.append({"hooks": [hook]})
s.setdefault("enabledPlugins", {}).update({p: True for p in [
  "hyperframes@hyperframes", "video-shotcraft@motion-extras", "motion-design-studio@frankx-motion",
  "manim-skill@manim-skill", "figma@claude-plugins-official", "superpowers@claude-plugins-official"]})
m = s.setdefault("extraKnownMarketplaces", {})
for name, repo in [("claude-plugins-official", "anthropics/claude-plugins-official"), ("hyperframes", "heygen-com/hyperframes"),
                   ("frankx-motion", "frankxai/awesome-motion-design-agent-skills"), ("manim-skill", "Yusuke710/manim-skill")]:
    m.setdefault(name, {"source": {"source": "github", "repo": repo}})
m["motion-extras"] = {"source": {"source": "directory", "path": "./video-kit/plugins/marketplace"}}
json.dump(s, open(p, "w"), indent=2); print("settings: plugins + startup hook added to", p)
PY
fi

bash "$KIT/install-plugins.sh" "$([ $MODE = user ] && echo user || echo project)" || echo "plugins: skipped (no claude CLI)"

if [ $TOOLS = 1 ]; then
  bash "$KIT/toolchain/setup.sh"          # ffmpeg-based editing toolchain: matting, captions, ASR, fonts
  bash "$KIT/toolchain/motion/setup.sh"   # HyperFrames, Remotion, Motion Canvas, Manim, Kokoro voice
fi
echo "Done. See INSTALL.md for connectors and the two zips to upload by hand."
