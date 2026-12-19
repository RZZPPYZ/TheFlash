# ⚡ The Flash

**Lightning-fast idea capture for Windows and macOS.**

[English](README.md) | [中文](README_CN.md)

---

**Lightning-fast idea capture for Windows and macOS.** Press a global hotkey, type your thought, save, and get back to what you were doing — all in seconds.

### Features

- **Instant wake-up** — `Ctrl+Shift+F` (Windows) or `Cmd+Shift+F` (macOS) summons the editor from any application
- **Daily draft** — unsaved text auto-persists; re-open on the same day and your draft is restored
- **Safe editing** — the current note is saved before switching, creating a new note, merging, hiding, closing, or quitting; a failed save is shown and aborts the action
- **All notes sidebar** — collapsible left panel lists every saved note by default; click to reload and keep editing
- **Full Markdown editor** — CodeMirror syntax highlighting and toolbar controls for H1–H6, bold, italic, underline, strikethrough, quotes, lists, tasks, links, images, code, tables, rules, and Mermaid
- **Markdown & Mermaid preview** — render GFM Markdown, flowcharts, sequence diagrams, and other Mermaid diagrams
- **In-place save** — editing a saved note keeps its file context across summon/hide and updates the original file instead of creating duplicates
- **Move notes to Trash** — hover any sidebar item, confirm, and restore it from the system Trash if needed
- **Merge notes** — `Ctrl+click` (Windows) or `Cmd+click` (macOS) to multi-select sidebar notes, then `Ctrl+E` / `Cmd+E` to merge them with Markdown section dividers; original notes go to the system Trash after confirmation
- **Font zoom** — `Ctrl+Scroll` (Windows) or `Cmd+Scroll` (macOS) to adjust editor font size (9–32px, persisted)
- **Dark / Light theme** — toggled via config
- **System tray** — lives in the tray; click to show the editor, use the tray menu to start a new note

### Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `Ctrl+Shift+F` (Windows) / `Cmd+Shift+F` (macOS) | Toggle editor (global hotkey) |
| `Ctrl+S` | Save note (keep window open) |
| `Ctrl+Enter` | Save and close |
| `Ctrl+N` | Save current & start new note |
| `Ctrl+Shift+H` | Toggle all-notes sidebar |
| `Ctrl+Shift+P` | Switch between Markdown editing and preview |
| `Ctrl+E` | Merge selected sidebar notes |
| `Ctrl+Scroll` | Zoom editor font |
| `Escape` | Auto-save & close |

On macOS, use `Cmd` in place of `Ctrl` for the remaining shortcuts.
Clearing the editor and saving no longer deletes the note file.

### Markdown editor and Mermaid preview

The source editor provides Markdown syntax highlighting and a full formatting toolbar. Use the code/eye controls in the title bar, or press `Ctrl+Shift+P`, to switch between source and rendered views. Mermaid diagrams use standard fenced code blocks:

````markdown
```mermaid
flowchart LR
  Idea --> Note
  Note --> Done
```
````

### Quick Start

```bash
cd electron-app
npm install
npm run dev          # launch with hot reload
```

### Build Packages

```bash
cd electron-app
npm run build:win    # Windows zip (run on Windows)
npm run build:mac    # macOS dmg + zip for x64 and arm64 (run on macOS)
```

Build each platform on its own OS. Packages are unsigned unless signing credentials are configured.
The GitHub Actions workflow in `.github/workflows/build.yml` runs the typecheck and builds both platforms in a matrix.

### Configuration

Edit the config file (Windows: `%APPDATA%/TheFlash/config.json`; macOS: `~/Library/Application Support/TheFlash/config.json`):

```json
{
  "version": 1,
  "hotkey": { "modifiers": ["Ctrl", "Shift"], "key": "F" },
  "save_path": "C:\\Users\\<you>\\Documents\\TheFlash_Notes",
  "window_geometry": { "x": null, "y": null, "width": 520, "height": 400 },
  "always_on_top": false,
  "auto_save_on_close": false,
  "start_minimized_to_tray": true,
  "theme": "dark"
}
```

The example `save_path` is a Windows path; on macOS the default is `/Users/<you>/Documents/TheFlash_Notes`. On macOS the default global hotkey uses `Command` instead of `Ctrl`.

By default, notes are saved under the system Documents folder as `TheFlash_Notes/YYYY-MM-DD_HH-MM-SS.md`.

### Tech Stack

- **Electron** — main process (window, tray, global hotkey, single instance)
- **electron-vite** + **React 18** + **TypeScript**
- **CodeMirror / react-markdown-editor** — Markdown source highlighting and formatting toolbar
- **Tailwind CSS** — neutral-gray modern theme
- **electron-builder** — Windows zip and macOS dmg/zip packages

### License

MIT
