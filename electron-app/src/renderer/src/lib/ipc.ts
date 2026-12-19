import type {
  AppConfig,
  ConfirmDialogOptions,
  DraftSnapshot,
  NoteSummary,
  SaveResult,
  ThemeName
} from '../../../shared/types'

const api = window.flash

export const flash = {
  saveNote: (text: string): Promise<SaveResult | null> => api.saveNote(text),
  getConfig: (): Promise<AppConfig> => api.getConfig(),
  confirmAction: (options: ConfirmDialogOptions): Promise<boolean> => api.confirmAction(options),
  showInFolder: (): Promise<void> => api.showInFolder(),
  hideWindow: (): void => api.hideWindow(),
  onFocusEditor: (cb: () => void): (() => void) => api.onFocusEditor(cb),
  onRequestNewNote: (cb: () => void): (() => void) => api.onRequestNewNote(cb),
  onRequestClose: (cb: () => void): (() => void) => api.onRequestClose(cb),
  onRequestQuit: (cb: () => void): (() => void) => api.onRequestQuit(cb),
  quitApp: (): void => api.quitApp(),
  saveDraft: (text: string, notePath: string | null): Promise<void> => api.saveDraft(text, notePath),
  clearDraft: (): Promise<void> => api.clearDraft(),
  getDraft: (): Promise<DraftSnapshot | null> => api.getDraft(),
  getNoteCount: (): Promise<number> => api.getNoteCount(),
  getNotes: (): Promise<NoteSummary[]> => api.getNotes(),
  loadNote: (filepath: string): Promise<string> => api.loadNote(filepath),
  updateNote: (filepath: string, text: string): Promise<SaveResult> => api.updateNote(filepath, text),
  deleteNote: (filepath: string): Promise<boolean> => api.deleteNote(filepath),
  setTheme: (theme: ThemeName): Promise<void> => api.setTheme(theme)
}
