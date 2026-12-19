import type {
  AppConfig,
  ConfirmDialogOptions,
  DraftSnapshot,
  NoteSummary,
  SaveResult,
  ThemeName
} from '../../shared/types'

interface FlashAPI {
  saveNote: (text: string) => Promise<SaveResult | null>
  getConfig: () => Promise<AppConfig>
  confirmAction: (options: ConfirmDialogOptions) => Promise<boolean>
  showInFolder: () => Promise<void>
  hideWindow: () => void
  onFocusEditor: (cb: () => void) => () => void
  onRequestNewNote: (cb: () => void) => () => void
  onRequestClose: (cb: () => void) => () => void
  onRequestQuit: (cb: () => void) => () => void
  quitApp: () => void
  saveDraft: (text: string, notePath: string | null) => Promise<void>
  clearDraft: () => Promise<void>
  getDraft: () => Promise<DraftSnapshot | null>
  getNoteCount: () => Promise<number>
  getNotes: () => Promise<NoteSummary[]>
  loadNote: (filepath: string) => Promise<string>
  updateNote: (filepath: string, text: string) => Promise<SaveResult>
  deleteNote: (filepath: string) => Promise<boolean>
  setTheme: (theme: ThemeName) => Promise<void>
}

declare global {
  interface Window {
    flash: FlashAPI
  }
}

export {}
