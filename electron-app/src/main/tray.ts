/**
 * System tray — migrated from python-legacy/theflash/app.py (_setup_tray).
 * Menu: Show Editor · New Note · Open Notes Folder · Exit.
 * Single-click shows the editor; double-click/New Note asks the renderer to
 * run its save-first new-note flow (never clears the buffer directly).
 */

import { Tray, Menu, nativeImage } from 'electron'
import type { NativeImage } from 'electron'
import { join } from 'path'

let tray: Tray | null = null

/** Build a small amber lightning-bolt 32x32 icon programmatically. */
function buildIcon(): NativeImage {
  const img = nativeImage.createEmpty()
  return img // placeholder; replaced by resources/icon.png when packaged
}

function loadTrayIcon(): NativeImage {
  const icon = nativeImage.createFromPath(join(__dirname, '../../resources/icon.png'))
  if (icon.isEmpty()) return buildIcon()
  if (process.platform === 'darwin') {
    // macOS menu-bar icons are small monochrome template images.
    const template = icon.resize({ width: 18, height: 18 })
    template.setTemplateImage(true)
    return template
  }
  return icon
}

export function createTray(handlers: {
  onShow: () => void
  onNewNote: () => void
  onOpenFolder: () => void
  onExit: () => void
}): Tray {
  tray = new Tray(loadTrayIcon())
  tray.setToolTip('The Flash — Quick Notes')

  const menu = Menu.buildFromTemplate([
    { label: 'Show Editor', click: handlers.onShow },
    { label: 'New Note', click: handlers.onNewNote },
    { label: 'Open Notes Folder', click: handlers.onOpenFolder },
    { type: 'separator' },
    { label: 'Exit The Flash', click: handlers.onExit }
  ])

  tray.setContextMenu(menu)
  tray.on('click', handlers.onShow)
  tray.on('double-click', handlers.onNewNote)

  return tray
}

export function destroyTray(): void {
  if (tray) {
    tray.destroy()
    tray = null
  }
}
