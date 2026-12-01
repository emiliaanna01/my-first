#!/bin/bash
# Cloud sessions only: reinstall the video plugins and toolchain when a fresh container starts.
# Skills need nothing here: they are committed in .claude/skills. Idempotent and non-interactive.
set -euo pipefail
[ "${CLAUDE_CODE_REMOTE:-}" = "true" ] || exit 0
cd "$CLAUDE_PROJECT_DIR"
bash video-kit/install-plugins.sh || echo "session-start: some plugins failed to install" >&2
bash video-kit/toolchain/setup.sh || echo "session-start: video toolchain setup failed" >&2
bash video-kit/toolchain/motion/setup.sh || echo "session-start: motion toolkit setup failed" >&2
[ -n "${CLAUDE_ENV_FILE:-}" ] && echo 'export PATH="$HOME/.venvs/tts/bin:$HOME/.local/bin:$PATH"' >> "$CLAUDE_ENV_FILE"
exit 0
