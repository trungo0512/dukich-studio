# Du Kích Studio (`dukich-studio`)

**Local-first editorial slide presenter, A4 Word Note editor, Apollo AI copilot, document viewer (PDF / Word / PowerPoint), Classes & Students manager, and infinite whiteboard built for teachers, trainers, and presenters.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Built with Vite](https://img.shields.io/badge/Vite-6.x-646CFF.svg)](https://vite.dev/)
[![Local First](https://img.shields.io/badge/Storage-Local%20First-2E7D32.svg)](#project-structure)

No cloud lock-in, no subscriptions, no database setup. Your decks, A4 notes, class rosters, documents, and whiteboards live as plain files inside your local folder and run directly in the browser on `http://localhost:5288/`.

![Du Kích Studio Launcher](docs/screenshots/launcher.png)

---

## Key Features

- **Editorial 16:9 Slide Deck & Slide Studio (`E`)**: 10 structured layouts on a toggleable graph-paper canvas (`G`), animated highlighter sweeps, docked live editor with Undo/Redo, drag-and-drop image upload, and drag-to-reorder slide bar.
- **Minimalistic A4 Word Editor & Present Mode**: Distraction-free paginated A4 editor built on TipTap with collapsible Outline/Pages pane, Insert/Format inspector (blocks, callouts, tables, KaTeX math, dividers), sticky formatting toolbar, and clean Present Mode.
- **Apollo AI Assistant (`Ctrl+J`) - Cloud & 100% Local**:
  - Supports **Google Gemini / Gemma** (prioritized suggestions: `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemma-4-26b-a4b-it`), **OpenAI**, **Anthropic Claude**, and **Local AI (Ollama / LM Studio / Custom OpenAI-compatible)** with one-click installed model scanning.
  - Reads live Workspace totals, active A4 notes, slide decks, dashboard weather/tasks, and Classes & Students rosters, and applies draft Slides, A4 Note blocks, Classes, and Students with explicit `Apply` review.
- **Classes & Students Manager (`?classes=1`)**: Manage classes (teacher, level, syllabus, location/room, start-end dates, per-day AM/PM time slots, random or custom `@code`) and multi-class student directories stored locally in `data/` (excluded from Git).
- **Dashboard Bento Widgets**: Live Ho Chi Minh City Weather & borderless Clock, palette-adaptive To-Do Agenda, and clickable Classes & Students summary card.
- **Documents Presenter (`Docs`)**: Fullscreen read-only presenter for **PDF**, **PowerPoint (`.pptx`, `.ppt`)**, and **Word (`.docx`, `.doc`)** with `1P/2P` spread view, `60%-300%` zoom, 6-column thumbnail grid, and persistent per-page annotations.
- **Infinite Canvas Whiteboard (`Board`) & STEM Teaching Suite (`∑`)**: Excalidraw canvas with local save (`Ctrl+S`), PNG export, KaTeX Formula Builder (`K`), interactive 3D Solid Geometry (`J`), Function Graph Plotter `y = f(x)` (`Y`), and Line/Bar/Pie Charts (`B`).
- **Color Palettes (Light & Dark) & Bilingual UI (`EN / VN`)**: Theme palettes synced across Launcher, Word Editor, Classes, Whiteboard, and `brandsheet.html`, with one-click English/Vietnamese switching.

<p>
  <img src="docs/screenshots/slide-deck.png" alt="Editorial 16:9 Slide Deck" width="49%" />
  <img src="docs/screenshots/whiteboard.png" alt="Whiteboard Infinite Canvas" width="49%" />
</p>

---

## Security & API Key Privacy

Du Kich Studio is designed so neither your personal API keys nor your students' records ever touch Git or unencrypted browser storage:

- **Encrypted API Key Vault Outside the Repo**: Saved API keys are never stored in `localStorage`, `sessionStorage`, or inside this project directory. They live in an OS-scoped user data folder (`%LOCALAPPDATA%\DuKichStudio\apollo-vault.v1.json` on Windows, `~/.config/DuKichStudio/apollo-vault.v1.json` on macOS/Linux).
- **Authenticated Encryption at Rest**: Keys are encrypted using `AES-256-GCM` with a per-secret Data Encryption Key wrapped by **Windows DPAPI (`CurrentUser` scope)** on Windows or a `0o600` restricted master keyfile on macOS/Linux. Optional **Session-only mode** keeps the key strictly in RAM until the server stops.
- **Same-Origin Local Proxy & Redaction**: All AI provider calls route through the local Vite middleware (`/@api/ai/*`) enforced with `localhost:5288` Host/Origin/Sec-Fetch checks, a per-session random `X-DK-Session-Token`, SSRF protection on local/custom URLs, and automatic secret redaction (`AIza...`, `sk-...`, `sk-ant-...`) from error responses.
- **Git-Ignored Local Data**: `.gitignore` strictly excludes `data/` (classes & students), `.env*`, `*.key`, `*.enc`, and any vault files. Always verify `git status` before pushing forks or custom backups.

---

## Quick Start

### Option 1: One-Click Start (No Coding Required)

1. Install **[Node.js LTS](https://nodejs.org/)** (v18 or newer, one-time install).
2. Click **Code** -> **Download ZIP**, then extract anywhere on your computer (for example `Documents/dukich-studio`).
3. Double-click **`Start-Windows.bat`** (Windows) or **`Start-Mac.command`** (macOS).

- First launch installs packages automatically and opens `http://localhost:5288/` in your browser.
- **macOS first-time note:** If macOS blocks the script on first run, right-click `Start-Mac.command` -> **Open** -> **Open** (only needed once).

### Option 2: Guided Setup with an AI Agent (Auto-Customize Brand & Palette)

Open this repository in **Antigravity, Claude Code, Cursor, Codex, or Windsurf** and send this prompt:

> *"Tải repo https://github.com/trungo0512/dukich-studio về máy (hoặc mở thư mục hiện tại), đọc `SETUP_AGENT.md` và tiến hành setup cho tôi."*

### Option 3: Developer Setup (Terminal / Git)

Requires **Node.js >= 18**.

```bash
git clone https://github.com/trungo0512/dukich-studio.git
cd dukich-studio
npm install
npm run dev
```

Open:
- App Launcher: `http://localhost:5288/`
- Classes & Students: `http://localhost:5288/?classes=1`
- Design System & Palette Brandsheet: `http://localhost:5288/brandsheet.html`

> **Optional Word (`.docx`/`.doc`) conversion:** PDF and PowerPoint work out of the box. For pixel-accurate Word rendering inside Documents, install [LibreOffice](https://www.libreoffice.org/download/download-libreoffice/) (free).

---

## Keyboard Shortcuts

| Context | Key | Action |
|---|---|---|
| **Global / Editor** | `Ctrl+J` | Open / Minimize Apollo AI Assistant |
| **Slides / Docs** | `←` / `→` | Previous / Next slide or page |
| **Slides / Docs** | `G` / `F` | Toggle Graph Grid / Fullscreen |
| **Slides** | `E` | Open / Close Slide Studio Editor |
| **Teacher Tools** | `V` / `L` / `P` / `R` / `T` / `H` / `S` | Hand / Laser / Pen / Box / Text / Highlighter / Spotlight |
| **Classroom Widgets** | `N` / `K` / `M` | Spawn Floating Note Box / STEM Symbols & Formula / Toggle Mini Timer |
| **Whiteboard** | `V` / `Q` / `R` / `D` / `O` / `P` / `T` / `H` / `L` | Hand / Select / Rect / Diamond / Ellipse / Pen / Text / Smart Highlighter / Laser |
| **Whiteboard STEM** | `K` / `J` / `Y` / `B` | STEM Symbols & Formula / 3D Solid Geometry / Function Graph `y=f(x)` / Line-Bar-Pie Charts |
| **Editing** | `Ctrl+Z` / `Ctrl+S` | Undo / Save immediately |

---

## Project Structure

```text
dukich-studio/
├── assets/images/        # Light & Dark SVG brand logos
├── decks/
│   ├── my-folder-1/      # Starter walkthrough & interactive quiz decks
│   ├── ebooks/           # Stored PDF / Word / PPTX documents
│   ├── whiteboards/      # Saved infinite whiteboards (meta.json + board.json)
│   └── _template/        # Hidden starter deck schema template
├── server/               # Local encrypted AI vault, Classes JSON store & security guard
├── src/
│   ├── components/       # Launcher, Word Editor, Apollo Copilot, Classes, Presenters, Whiteboard
│   ├── lib/              # Brand config, i18n, theme switcher, Apollo actions, deck/doc/class clients
│   └── styles/           # Design tokens (themes.css) & UI styles (engine.css)
├── brandsheet.html       # Interactive design system & color palette preview
├── DECK_GUIDE.md         # Slide & interactive question JSON schema reference
├── SETUP_AGENT.md        # Step-by-step onboarding script for AI Agents
├── Start-Windows.bat     # 1-click launcher for Windows
├── Start-Mac.command     # 1-click launcher for macOS
└── vite.config.js        # Local APIs, AI proxy & hybrid document conversion middleware
```

---

## Open Source Credits

Du Kích Studio stands on the shoulders of great open-source projects:

- [Excalidraw](https://github.com/excalidraw/excalidraw) (MIT License) - Infinite whiteboard canvas engine
- [TipTap](https://github.com/ueberdosis/tiptap) (MIT License) - Extensible A4 rich-text Word editor
- [DOMPurify](https://github.com/cure53/DOMPurify) (Apache-2.0 / MPL-2.0 License) - Safe HTML sanitization for AI markdown rendering
- [KaTeX](https://github.com/KaTeX/KaTeX) (MIT License) - Fast math and chemistry formula typesetting
- [PDF.js](https://github.com/mozilla/pdf.js) (Apache-2.0 License) - High-DPI PDF rendering
- [docx-preview](https://github.com/VolodymyrBaydalka/docxjs) (Apache-2.0 License) & [pptx-preview](https://github.com/pipipi-pikachu/pptx-preview) (MIT License) - Client-side Office fallback viewers
- [Vite](https://github.com/vitejs/vite) (MIT License) & [React](https://github.com/facebook/react) (MIT License)

---

## License

Released under the [MIT License](LICENSE) by **Du Kich Studio** ([@trungo0512](https://github.com/trungo0512)).
