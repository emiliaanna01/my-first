# my-first: project index

This repository is the workspace: Claude setup, video and design toolkits, and projects that run
automations from here. Each folder is one project. This index says what each one is.
Detailed notes are in each folder's own `README.md` where one exists.

**Where the latest work is:** the working branch is `claude/friendly-cerf-x5ro5z`. The daily
Path Abroad update commits there, and `main` is brought up to date from it with a pull request.

## Moved to their own private repositories
On 10 December 2026 these projects moved out of `my-first`, each with its full history.
Work on them in the new repository. Older commits here still contain them.

| Repository | Folders |
|---|---|
| [`roundhouse`](https://github.com/emiliaanna01/roundhouse) | `round-house/`, `roundhouse-sites/`, `launch/` |
| [`client-work`](https://github.com/emiliaanna01/client-work) | `dusky-lark-sample/`, `marginbird/`, `play-and-grow/` |
| [`apps`](https://github.com/emiliaanna01/apps) | `notifilter-android/`, `chess-2p/`, `opencode-bot/`, `control-room/` |
| [`research`](https://github.com/emiliaanna01/research) | `bd-land-atlas/`, `loopwise/` |
| [`trading-backtests`](https://github.com/emiliaanna01/trading-backtests) | `backtests/` |

The MarginBird live website is in [`MarginBird-Site`](https://github.com/emiliaanna01/MarginBird-Site).

## Apps and tools
| Folder | What it is |
|---|---|
| `deck/` | TweetDeck-style dashboard: calendar, tasks with timers, X profile (static site) |
| `command-center/` | Command Center: plan-my-day task app with a day view (in progress) |
| `ceo/` | CEO bridge: Claude writes tasks, a runner on your PC has opencode do them |

## Research and planning
| Folder | What it is |
|---|---|
| `study-abroad/` | Path Abroad: Master's scholarship and admissions tracker with a daily Telegram update |
| `trader/` | Working folder for the trader skills (only the rules are stored) |

## Video and design toolkits
| Folder | What it is |
|---|---|
| `tools/`, `edit/`, `sources/`, `exports/` | Short-form video editing: background replacement, captions, raw clips and exports (see below) |
| `reels/` | Remotion project for the IT Reelsmaker plugin |
| `motion/` | Motion design toolkit: HyperFrames, Remotion, Manim, voiceover |
| `web-design/` | Website-building toolkit: design skills, guides, starter page |
| `docs/` | Reference lists and design plans |

## Setup files
| Path | What it is |
|---|---|
| `CLAUDE.md` | Notes Claude reads at the start of every chat in this repository |
| `.claude/` | Claude skills, settings and the start-of-session setup hook |
| `.github/workflows/` | Automations: Path Abroad morning update and menu replies |
| `setup.sh`, `requirements.txt` | Installs the video-editing tools |
| `.mcp.json`, `it-reelsmaker.json` | Connector and plugin settings |

---

## Video editing toolkit

CPU-only tools for turning a raw talking-head clip into a styled 9:16 Short
(warm background, word-by-word captions, glowing titles).

### Setup
```bash
./setup.sh                       # venv, models, fonts (idempotent)
source ~/.venvs/video/bin/activate
```

### Tools
| Step | Command | Engine |
|---|---|---|
| Cut silences / dead air | `auto-editor IN.mp4 --margin 0.15s -o cut.mp4` | auto-editor |
| Replace background | `python tools/matte.py cut.mp4 room.jpg matted.mp4` | RobustVideoMatting (ONNX), ~4 fps at 1080x1920 |
| Captions + titles | `python tools/captions.py matted.mp4 subs.ass --title "Level One@9-11"` | Parakeet TDT 0.6B (English, word timestamps) |
| Burn in | `ffmpeg -i matted.mp4 -vf ass=subs.ass -c:a copy final.mp4` | ffmpeg + libass |

Also installed for upcoming effects: MediaPipe (hand tracking for the energy-orb
VFX, face detection for auto punch-in zooms, hair/body segmentation), rembg
(BiRefNet stills), Whisper-small ONNX (non-English speech).

### IT Reelsmaker plugin
`it-reelsmaker.json` points the plugin at this project; `reels/` is its Remotion project (ReelKit).
Its default transcriber (faster-whisper) needs Hugging Face, which this environment blocks, so transcripts come
from Parakeet instead:
```bash
python <plugin>/scripts/transcribe.py audio edit/<id> <source>       # prints the 16 kHz WAV path
python tools/asr.py edit/<id>/audio16k-<stem>.wav edit/<id>/transcripts/<stem>.json --source <source>
python <plugin>/scripts/transcribe.py check edit/<id>/transcripts/<stem>.json
```

### Motion design resources
`docs/motion-design-claude-resources.md` lists the Claude skills, MCP connectors, GitHub repos, free tools/assets and
YouTube tutorials for motion design and product launch videos.
Everything Claude can run from that list is installed: 78 skills in `.claude/skills/` (incl. `hallmark`), 6 plugins
(HyperFrames, video-shotcraft, motion-design-studio, manim-skill, Figma, superpowers) and the frameworks via
`./motion/setup.sh`. A SessionStart hook (`.claude/hooks/session-start.sh`) rebuilds the plugins and tools in every
fresh cloud container, so nothing is lost when it resets.
See `motion/README.md` and `motion/MCP.md`.

### Deck
`deck/` is a free, static TweetDeck-style website with columns for today's Google Calendar, running tasks
with timers and an optional X profile embed. It uses no paid APIs. See `deck/README.md` for setup and free hosting.

### Web design toolkit
`web-design/` holds the website-building setup: 25 design, UI/UX, animation (GSAP) and quality skills
in `.claude/skills/`, MCP servers in `.mcp.json`, inspiration and component guides, a screenshot
tool and a starter page. Start with `web-design/README.md`.

## CEO bridge: Claude runs opencode on your PC
`ceo/` lets Claude in the browser act as the lead: it writes tasks to `ceo/tasks/todo/`, a runner on
your Windows PC (`ceo/start_runner.bat`) has opencode do them and pushes back reports, and Claude
reviews and plans the next step. Setup and safety notes: `ceo/README.md`.
