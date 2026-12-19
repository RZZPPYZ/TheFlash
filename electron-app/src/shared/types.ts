/**
 * Shared types and constants — imported by both main and renderer.
 *
 * Keeping the config.json shape identical to the legacy Python app
 * (see python-legacy/theflash/config.py) so user data migrates untouched.
 */

export interface HotkeyConfig {
  modifiers: string[] // e.g. ["Ctrl", "Shift"]
  key: string // e.g. "F"
}

export interface WindowGeometry {
  x: number | null
  y: number | null
  width: number
  height: number
}

export type ThemeName = 'dark' | 'light'

export interface AppConfig {
  version: number
  hotkey: HotkeyConfig
  save_path: string
  window_geometry: WindowGeometry
  always_on_top: boolean
  auto_save_on_close: boolean
  start_minimized_to_tray: boolean
  theme: ThemeName
}

/** Default config — deep-clone on read to avoid shared-mutable bug from python-legacy/config.py:53. */
export const DEFAULT_CONFIG: AppConfig = {
  version: 1,
  hotkey: { modifiers: ['Ctrl', 'Shift'], key: 'F' },
  save_path: '', // filled at runtime from getDefaultSavePath()
  window_geometry: { x: null, y: null, width: 520, height: 400 },
  always_on_top: false,
  auto_save_on_close: false,
  start_minimized_to_tray: true,
  theme: 'dark'
}

export interface ConfirmDialogOptions {
  title: string
  message: string
  detail?: string
  confirmLabel?: string
  cancelLabel?: string
}

/** IPC channel names — single source of truth for main/preload/renderer. */
export const IPC = {
  SAVE_NOTE: 'flash:save-note', // renderer → main: persist text, returns SaveResult|null
  GET_CONFIG: 'flash:get-config', // renderer → main: get config snapshot
  CONFIRM_ACTION: 'flash:confirm-action', // renderer → main: native confirm dialog
  SHOW_IN_FOLDER: 'flash:show-in-folder', // renderer → main: open notes dir
  HIDE_WINDOW: 'flash:hide-window', // renderer → main: hide editor (after save / escape)
  FOCUS_EDITOR: 'flash:focus-editor', // main → renderer: focus the active editor
  REQUEST_NEW_NOTE: 'flash:request-new-note', // main → renderer: save current, then start a fresh note
  REQUEST_CLOSE: 'flash:request-close', // main → renderer: save current, then hide the window
  REQUEST_QUIT: 'flash:request-quit', // main → renderer: save current, then let the app exit
  QUIT_APP: 'flash:quit-app', // renderer → main: save finished, exit now
  SAVE_DRAFT: 'flash:save-draft', // renderer → main: persist daily draft
  CLEAR_DRAFT: 'flash:clear-draft', // renderer → main: delete draft
  GET_DRAFT: 'flash:get-draft', // renderer → main: load the current draft
  GET_NOTE_COUNT: 'flash:get-note-count', // renderer → main: count all saved notes
  GET_NOTES: 'flash:get-notes', // renderer → main: list all saved notes with preview
  LOAD_NOTE: 'flash:load-note', // renderer → main: read note file content
  UPDATE_NOTE: 'flash:update-note', // renderer → main: update existing note in-place
  DELETE_NOTE: 'flash:delete-note', // renderer → main: delete a note file
  SET_THEME: 'flash:set-theme' // renderer → main: switch dark/light theme
} as const

export interface SaveResult {
  path: string
}

export interface DraftSnapshot {
  date: string
  text: string
  notePath: string | null
}

export interface NoteSummary {
  filename: string
  date: string
  time: string
  preview: string
  path: string
}
