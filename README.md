# my-first: project index

This repository holds many separate projects, one per folder. This index says what each one is.
Detailed notes are in each folder's own `README.md` where one exists.

**Where the latest work is:** the working branch is `claude/friendly-cerf-x5ro5z`. The daily
Path Abroad update commits there, and `main` is brought up to date from it with a pull request.

## Business and client work
| Folder | What it is |
|---|---|
| `round-house/` | Round House agency website (Next.js), revision D |
| `roundhouse-sites/` | Eleven static website concepts for Round House |
| `launch/` | Round House launch film and "how it works" video (HyperFrames) |
| `marginbird/` | MarginBird design work: brand, hero layout options, previews. The live site is in the separate `MarginBird-Site` repository |
| `dusky-lark-sample/` | Dusky Lark sample social posts, photoshoots, carousel concepts, pilot proposal and emails |
| `play-and-grow/` | Play & Grow single-page site |

## Apps and tools
| Folder | What it is |
|---|---|
| `notifilter-android/` | NotiFilter: Android app that removes unwanted notifications |
| `chess-2p/` | Pass & Play Chess: offline two-player Android chess (APK built by GitHub Actions) |
| `opencode-bot/` | Telegram bot that drives opencode on your PC |
| `deck/` | TweetDeck-style dashboard: calendar, tasks with timers, X profile (static site) |
| `control-room/` | Daily dashboard: Google Calendar, Notion tasks, feeds and systems (Vercel) |
| `command-center/` | Command Center: plan-my-day task app with a day view (in progress) |
| `ceo/` | CEO bridge: Claude writes tasks, a runner on your PC has opencode do them |
| `loopwise/` | Loopwise: AI copilot for industrial process control, with a business plan |

## Research and planning
| Folder | What it is |
|---|---|
| `study-abroad/` | Path Abroad: Master's scholarship and admissions tracker with a daily Telegram update |
| `bd-land-atlas/` | Bangladesh land verification research, upazila map and buyer's checklist |
| `backtests/` | Forex and gold strategy backtests (not financial advice) |
| `trader/` | Rules for the day-trader skill (working state is not stored) |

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
| `.github/workflows/` | Automations: chess APK build, Path Abroad morning update and menu replies |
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

## Loopwise: AI control-room copilot
`loopwise/` is a free, browser-only AI agent for industrial automation. It watches a simulated wastewater
pumping station, diagnoses faults (cavitation, sensor drift, stuck valve, hunting PID loop, bearing wear,
storm inflow), tests fixes on a digital twin and proposes actions for operator approval. It runs with a
built-in reasoner or any free OpenAI-compatible LLM (Groq, OpenRouter, Gemini, Ollama).
See `loopwise/README.md`, and `loopwise/BUSINESS.md` for how to sell it.

## Pass & Play Chess
`chess-2p/` is an offline two-player chess app for Android (chess.com-style board, clocks with
increment, all draw rules). Build the APK with `chess-2p/build-apk.sh`; see `chess-2p/README.md`.

## Control room dashboard
`control-room/` is a personal start page for the working day: Google Calendar, Notion tasks, X and industry
feeds (with CISA ICS advisories for the vendors you use), reachability checks for gateways and PLCs, and grouped
work tabs, laid out like an ISA-101 HMI with an alarm banner. `cd control-room && npm install && npm start`,
then open http://127.0.0.1:4300. See `control-room/README.md` to connect your accounts.

## CEO bridge: Claude runs opencode on your PC
`ceo/` lets Claude in the browser act as the lead: it writes tasks to `ceo/tasks/todo/`, a runner on
your Windows PC (`ceo/start_runner.bat`) has opencode do them and pushes back reports, and Claude
reviews and plans the next step. Setup and safety notes: `ceo/README.md`.
