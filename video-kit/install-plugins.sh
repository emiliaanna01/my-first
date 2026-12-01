#!/bin/bash
# Adds the marketplaces and installs the six video plugins with the `claude` CLI. Safe to re-run.
# Usage: bash install-plugins.sh [user|project]   (default: user = available in every project)
set -uo pipefail
SCOPE="${1:-user}"
KIT="$(cd "$(dirname "$0")" && pwd)"
command -v claude >/dev/null || { echo "Claude Code CLI not found; install it first (see INSTALL.md)"; exit 1; }
for m in anthropics/claude-plugins-official heygen-com/hyperframes frankxai/awesome-motion-design-agent-skills Yusuke710/manim-skill "$KIT/plugins/marketplace"; do
  claude plugin marketplace add "$m" >/dev/null 2>&1 || true
done
for p in hyperframes@hyperframes video-shotcraft@motion-extras motion-design-studio@frankx-motion \
         manim-skill@manim-skill figma@claude-plugins-official superpowers@claude-plugins-official; do
  if claude plugin install "$p" --scope "$SCOPE" -y >/dev/null 2>&1; then echo "ok    $p"; else echo "FAIL  $p"; fi
done
