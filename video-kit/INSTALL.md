# Video kit: install everything in a new setup

Every video skill, plugin, tool and connector used for the videos made so far, in one folder.
Gathered from these chats: Documentary videos, vox style video edit, website lunch video edit,
Motion design and video launch resources, Roundhouse Website Launch Video, and the talking-head edits in this repo.

## Quick start

| Where you want it | Do this |
|---|---|
| **Claude Code on your computer** (all projects) | `bash install.sh` |
| **Claude Code cloud sessions** (claude.ai/code) | `bash install.sh --project /path/to/repo`, then commit and merge to the default branch |
| **claude.ai chat / Claude app** (no terminal) | Upload the skill zips by hand (see step 4) |

| **OpenCode** | `bash install-opencode.sh` (Windows: `pwsh .\install-opencode.ps1`), see below |

Add `--no-tools` to install only skills and plugins, without the Python/npm toolchain (much faster).

## OpenCode

```bash
bash install-opencode.sh
```
This does three things:
1. Copies all 77 skills to `~/.config/opencode/skills/`. Use `--project DIR` for `DIR/.opencode/skills/` instead.
   It also clones `video-shotcraft` there, which is too big to ship in the kit at 57 MB.
2. Adds the ElevenLabs, HeyGen, Higgsfield and Figma connectors to `opencode.json`. The config shape follows your
   OpenCode version: 1.x uses `mcp.<name>`, 2.x uses `mcp.servers.<name>`. Sign in once per connector:
   ```bash
   opencode mcp auth elevenlabs
   ```
3. Runs the same Python/npm toolchain as for Claude Code. Skip it with `--no-tools`.

Tested with OpenCode 1.19.6: all 77 skills load (check with `opencode debug skill`), and all 4 connectors are
registered (check with `opencode mcp list`).

**Windows:** run `install-opencode.sh` in Git Bash or WSL, or `install-opencode.ps1` in PowerShell 7 (`pwsh`).
The PowerShell version installs only skills and connectors; run the toolchain scripts in WSL.

**What's different from Claude Code**
- **Plugins don't exist in OpenCode.** Their skills are already in `skills/` as plain skills:
  - hyperframes: `figma`, `slideshow`, `remotion-to-hyperframes`, `reverse-any-video`, `style-sampling`
  - motion-design-studio: `motion-director`, `web-motion-auditor`, `remotion-video-agent`, `generative-media-director`,
    `site-motion-excellence-director`
  - manim-skill: `manim-skill`
  - video-shotcraft: cloned by the installer
  - The `superpowers` plugin isn't video-related, so it was left out.
- **it-reelsmaker** comes from your claude.ai account and isn't a file you have, so it isn't in the kit and won't
  appear in OpenCode. Its Remotion project (`reels/`) and helper scripts are in this repo.
- **Skill names:** OpenCode requires each skill's `name:` to match its folder. 15 skills were renamed, so the
  `orkas-*` skills are now called `orkas-stage-plan` and so on instead of `stage-plan`, `lottie-motion-design`
  instead of `motion-design`, and `math-to-manim` instead of `Math-To-Manim`.
- **Skill quality depends on the model.** These skills were written for and tested with Claude. Use a strong model in
  OpenCode, such as Claude through your Anthropic login or API key, or results will be weaker.

On **Windows**, run the commands in **Git Bash** or **WSL**. The toolchain scripts use bash, `apt-get` and Python
venvs, so the full toolchain is happiest in WSL (Ubuntu). Skills and plugins work from Git Bash.
`papercut` has its own Windows installer: `skills/papercut/setup.ps1`.

---

## 1. Skills (77, in `skills/`)

`install.sh` copies them to `~/.claude/skills/` (every project) or to `<repo>/.claude/skills/` with `--project`.

**Made for you in earlier chats**
| Skill | What it makes |
|---|---|
| `documentary-reel` | 55–70 s archival-history reels: sepia look, female narrator, typed documents, light beam, −14 LUFS |
| `motion-reel` | Code-only motion reels in 3 looks: neon glass promo, paper explainer, editorial collage |
| `papercut` | Vox-style paper-collage documentaries from one topic (Wikimedia photos, Kokoro voice, HyperFrames) |
| `brag`, `brag-slim` | Website → launch video with HyperFrames |

**Remotion:** `remotion-best-practices`, `remotion-create`, `-render`, `-studio`, `-captions`, `-markup`, `-maps`,
`-multimedia`, `-interactivity`, `-saas`, `-docs`, `-upgrade`, `remotion-motion-graphics`, `remotion-video`, `remotion`

**HyperFrames:** `hyperframes`, `hyperframes-cli`, `hyperframes-registry`, `media-use`

**Manim:** `manim-composer`, `manimce-best-practices`, `manimgl-best-practices`, `math-to-manim`

**GSAP / Lottie / After Effects:** `gsap-core`, `-timeline`, `-scrolltrigger`, `-react`, `-plugins`, `-utils`,
`-performance`, `-frameworks`, `lottie-motion-design`, `run-ae-motion`

**Video toolkit (digitalsamba):** `ffmpeg`, `moviepy`, `playwright-recording`, `synthetic-ui-demo`, `elevenlabs`,
`acestep` (music), `ltx2` (AI video), `qwen-edit`, `ideogram4`, `runpod`

**HeyGen:** `heygen-avatar`, `heygen-video`, `heygen-translate` (need the HeyGen connector or `HEYGEN_API_KEY`)

**Orkas VideoStudio:** 14 `orkas-*` skills (expect Orkas' `ovs` CLI)

**Safety:** `skill-inspector`, which scans a skill pack before you install it

**From the plugins, as plain skills** (so they also work outside Claude Code): `figma`, `slideshow`,
`remotion-to-hyperframes`, `reverse-any-video`, `style-sampling`, `motion-director`, `web-motion-auditor`,
`remotion-video-agent`, `generative-media-director`, `site-motion-excellence-director`, `manim-skill`

## 2. Plugins (6)

`install-plugins.sh` adds the marketplaces and installs them (it runs as part of `install.sh`).
Manual equivalent inside Claude Code: `/plugin marketplace add <repo>` then `/plugin install <name>`.

| Plugin | Marketplace |
|---|---|
| `hyperframes@hyperframes` | `heygen-com/hyperframes` |
| `video-shotcraft@motion-extras` | `plugins/marketplace` in this kit (points at `Vincentwei1021/video-shotcraft`) |
| `motion-design-studio@frankx-motion` | `frankxai/awesome-motion-design-agent-skills` |
| `manim-skill@manim-skill` | `Yusuke710/manim-skill` |
| `figma@claude-plugins-official` | `anthropics/claude-plugins-official` (sign in: `/mcp` → figma) |
| `superpowers@claude-plugins-official` | `anthropics/claude-plugins-official` |

**it-reelsmaker** (talking-head reels, Remotion ReelKit) is synced from your claude.ai account, so it appears
by itself in every session. To point it at a project, put an `it-reelsmaker.json` in the project root
(this repo has one).

## 3. Toolchain (`toolchain/`)

`toolchain/setup.sh` is the editing toolchain from this repo:
- **Python venv `~/.venvs/video`:** onnxruntime, OpenCV, MediaPipe, sherpa-onnx, auto-editor, rembg, moviepy, PyAV, pysubs2
- **Models in `~/.cache/video-models`:**
  - RobustVideoMatting (background replacement)
  - MediaPipe segmentation, hand and face models
  - YuNet face detection
  - Parakeet TDT 0.6B (English speech-to-text with word timings)
  - Whisper-small (other languages)
- **Fonts:** Poppins, DM Serif Display
- **Remotion helper:** a `remotion-chrome` wrapper (only needed in cloud sessions)
- **Scripts** in `toolchain/tools/`:
  - `matte.py`, `compose.py`, `matte_layers.py`: cut the speaker out
  - `director.py`, `sets.py`, `cozy_bg.py`: virtual camera and backgrounds
  - `captions.py`, `asr.py`: captions and transcripts
  - `sound.py`: generated sound effects and music

`toolchain/motion/setup.sh` is the motion toolkit:
- **npm:** HyperFrames, Remotion, Motion Canvas, Revideo, GSAP, Lottie, Three.js
- **Python:** Manim (`~/.venvs/manim`) and the **Kokoro** voice (`~/.venvs/tts`, used for every voiceover so far)
- **Reference repos** in `toolchain/motion/vendor/`

You also need **ffmpeg**, **Node 20+**, **Python 3.10+** and **git**. Cloud sessions already have them. On your PC:
```bash
winget install Gyan.FFmpeg OpenJS.NodeJS.LTS Python.Python.3.12 Git.Git
```

Other tools named in the skills, installed the first time a skill runs:
- `kokoro-onnx` model files (`kokoro-v1.0.onnx`, `voices-v1.0.bin`) from github.com/thewh1teagle/kokoro-onnx/releases
- `faster-whisper` (papercut's caption timing)
- `soxr`, `pyloudnorm`, `librosa`, `rubberband` (documentary and motion reel audio)
- **earshot** sound-effects bank: optional. It was a local folder in the Documentary chat and its source isn't
  recorded. Both skills work without it (they generate their own effects).
- **BiRefNet** + **Depth Anything v2**: the Porsche 2.5D car shots. They download from Hugging Face, which cloud
  sessions block, so they only work on your PC.

## 4. Things to add by hand

1. **`ugc-ad-director.zip`** and **`animation-skills.zip`** from the Motion design chat. They hold your AI Video
   Bootcamp PDFs (paid course material) and 36 animation skills plus a `motion-reviewer` agent. They were sent as
   downloads and are **not** in this kit or on GitHub, so use your downloaded copies:
   - Claude Code: unzip into `~/.claude/skills/`.
   - claude.ai: upload each skill folder as a zip in your account's skills settings.
2. **claude.ai chat (no Claude Code):** zip any folder from `skills/` (for example `documentary-reel`) and upload it
   the same way. Skills uploaded to your account also appear in cloud sessions.
3. **Connectors** (details in `toolchain/motion/MCP.md`):
   ```bash
   claude mcp add --transport http elevenlabs https://api.elevenlabs.io/v1/mcp
   ```
   ```bash
   claude mcp add --transport http heygen https://mcp.heygen.com/mcp/v1/
   ```
   ```bash
   claude mcp add --transport http higgsfield https://mcp.higgsfield.ai/mcp
   ```
   Then sign in with `/mcp`. On claude.ai, add the same URLs under Settings → Connectors.
   - **vidIQ:** needs re-authorizing in claude.ai connector settings (it also had 0 credits).
   - **Figma:** comes with the figma plugin.
   - **After Effects (ae-motion) and Blender (blender-mcp):** desktop only. Steps are in `MCP.md`.
4. **AI video generation** (Kling, Seedance, Veo, Runway, Higgsfield) needs an API key or credits. None was ever
   connected. The documentary workflow instead has you make stills and clips in Gemini or ChatGPT from prompts
   Claude writes.
5. **Cloud network:** papercut needs `commons.wikimedia.org` and `upload.wikimedia.org` allowed in the
   environment's network settings to download archive photos.

## 5. Cloud sessions keep nothing

Every new cloud chat starts with an empty container. With `install.sh --project <repo>` the skills are committed in
the repo, and `hooks/session-start.sh` reinstalls the plugins and toolchain when a session starts. The hook only
runs once the change is merged into the repo's **default branch** (or in sessions started on that branch).
