/**
 * Window lifecycle — migrated from python-legacy/theflash/ui/editor.py.
 *
 * The BrowserWindow is created ONCE at startup (kept hidden) and shown/hidden
 * on demand — same "pre-created for instant wake-up" design as the legacy
 * Toplevel.
 *
 * Fix vs legacy: visibility is decided with BrowserWindow.isVisible() instead
 * of Tk's window.state()=="normal", which broke on maximize/iconic
 * (python-legacy/theflash/ui/editor.py:284).
 */

import { BrowserWindow, screen, shell, nativeImage } from 'electron'
import { join } from 'path'
import { getConfig } from './state'
import { IPC, type WindowGeometry } from '../shared/types'

const MIN_WIDTH = 300
const MIN_HEIGHT = 180
const ALLOWED_EXTERNAL_PROTOCOLS = new Set(['http:', 'https:', 'mailto:'])

let win: BrowserWindow | null = null
let isQuitting = false

/** Send an event to the renderer, waiting for the page if it is still loading. */
function sendToRenderer(channel: string): void {
  if (!win) return
  const target = win
  if (target.webContents.isLoading()) {
    target.webContents.once('did-finish-load', () => {
      if (!target.isDestroyed()) target.webContents.send(channel)
    })
  } else {
    target.webContents.send(channel)
  }
}

/** Open a link in the system browser only for safe, external protocols. */
function openExternalUrl(rawUrl: string): void {
  try {
    const url = new URL(rawUrl)
    if (ALLOWED_EXTERNAL_PROTOCOLS.has(url.protocol)) {
      void shell.openExternal(rawUrl)
    }
  } catch {
    // Malformed URL — ignore.
  }
}

/** Keep reloads and in-app navigations working while blocking external ones. */
function isInternalNavigation(currentUrl: string, nextUrl: string): boolean {
  try {
    const current = new URL(currentUrl)
    const next = new URL(nextUrl)
    if (current.protocol !== next.protocol) return false
    if (current.protocol === 'file:') return current.pathname === next.pathname
    return current.origin === next.origin
  } catch {
    return false
  }
}

/** Called by the exit path so the 'close' handler stops hiding and lets go. */
export function markQuitting(): void {
  isQuitting = true
}

export function createWindow(): BrowserWindow {
  const geo = getConfig().get().window_geometry
  const dark = getConfig().get().theme === 'dark'

  win = new BrowserWindow({
    width: geo.width,
    height: geo.height,
    minWidth: MIN_WIDTH,
    minHeight: MIN_HEIGHT,
    show: false,
    frame: false,
    transparent: false,
    resizable: true,
    maximizable: false,
    fullscreenable: false,
    alwaysOnTop: false,
    icon: nativeImage.createFromPath(join(__dirname, '../../resources/icon.png')),
    backgroundColor: dark ? '#0f0f10' : '#fafafa',
    title: 'The Flash', // also used for single-instance FindWindow parity
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  // Position if we previously saved coordinates.
  if (geo.x != null && geo.y != null) {
    win.setPosition(geo.x, geo.y, false)
  }

  // Forward clicked links to the system browser (safe protocols only).
  win.webContents.setWindowOpenHandler(({ url }) => {
    openExternalUrl(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (event, url) => {
    if (isInternalNavigation(win?.webContents.getURL() ?? '', url)) return
    event.preventDefault()
    openExternalUrl(url)
  })

  // Clicking the custom title-bar ✕ sends a close request. Hide instead of
  // quitting so the app keeps living in the tray (parity with legacy WM_DELETE).
  win.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault()
      // Let the renderer save its current text before hiding.
      sendToRenderer(IPC.REQUEST_CLOSE)
    }
  })

  if (process.env['ELECTRON_RENDERER_URL']) {
    void win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    void win.loadFile(join(__dirname, '../renderer/index.html'))
  }

  return win
}

export function getWindow(): BrowserWindow | null {
  return win
}

/** Toggle visibility — used by the global hotkey. */
export function toggleWindow(): void {
  if (!win) return
  if (win.isVisible() && win.isFocused()) {
    sendToRenderer(IPC.REQUEST_CLOSE)
  } else {
    showWindow()
  }
}

/** Show the editor near the cursor. */
export function showWindow(): void {
  if (!win) return

  positionNearCursor()

  if (win.isMinimized()) win.restore()
  win.setAlwaysOnTop(false)
  win.show()
  win.focus()
  // Tell the renderer to focus the active editor now that the window is up.
  sendToRenderer(IPC.FOCUS_EDITOR)
}

/** Ask the renderer to run its save-first "new note" flow. */
export function requestNewNote(): void {
  if (!win) return
  showWindow()
  sendToRenderer(IPC.REQUEST_NEW_NOTE)
}

/** Ask the renderer to save, then confirm the quit through IPC.QUIT_APP. */
export function requestQuit(): void {
  if (!win) return
  // Show the window so a failed save can surface its error instead of exiting.
  showWindow()
  sendToRenderer(IPC.REQUEST_QUIT)
}

/** Hide the editor window (does not ask about unsaved — caller decides). */
export function hideWindow(): void {
  if (!win) return
  win.hide()
}

/** Position the window centered on the cursor, clamped to the screen. */
function positionNearCursor(): void {
  if (!win) return
  const [w, h] = win.getSize()
  const point = screen.getCursorScreenPoint()
  const display = screen.getDisplayNearestPoint(point)
  const b = display.workArea

  let x = point.x - Math.floor(w / 2)
  let y = point.y - 40 // slightly above cursor (parity with legacy)
  x = Math.max(b.x, Math.min(x, b.x + b.width - w))
  y = Math.max(b.y, Math.min(y, b.y + b.height - h))

  win.setPosition(x, y, false)
}

/** Persist current geometry back to config (called on save / on hide / on exit). */
export function saveGeometry(): void {
  if (!win) return
  const [width, height] = win.getSize()
  const [x, y] = win.getPosition()
  const geo: WindowGeometry = { x, y, width, height }
  getConfig().setGeometry(geo)
}
