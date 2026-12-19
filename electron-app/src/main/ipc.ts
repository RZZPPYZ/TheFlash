/**
 * IPC handlers — bridging renderer requests to main-process logic.
 * All channels are listed in shared/types.ts (IPC constant) and exposed
 * to the page only through the preload contextBridge.
 *
 * Design: the renderer drives the save+flash+hide flow (it owns textarea
 * state and the "✓ Saved" label). Main only exposes atomic operations:
 * save the text, ask for confirmation, open the folder, hide the window.
 */

import { ipcMain, dialog, shell } from 'electron'
import type { IpcMainEvent, IpcMainInvokeEvent } from 'electron'
import { getConfig, getNoteManager, getDraftManager } from './state'
import { IPC, type ConfirmDialogOptions, type SaveResult, type ThemeName } from '../shared/types'
import { getWindow, hideWindow, saveGeometry } from './window'

function assertTrustedSender(event: IpcMainEvent | IpcMainInvokeEvent): void {
  const win = getWindow()
  if (!win || win.isDestroyed() || event.sender.id !== win.webContents.id) {
    throw new Error('Rejected IPC request from an untrusted sender.')
  }
}

export function registerIpc(onQuitConfirmed: () => void): void {
  ipcMain.handle(IPC.SAVE_NOTE, async (e, text: string): Promise<SaveResult | null> => {
    assertTrustedSender(e)
    if (typeof text !== 'string' || !text.trim()) return null
    const nm = getNoteManager()
    return nm.save(text)
  })

  ipcMain.handle(IPC.GET_CONFIG, (e) => {
    assertTrustedSender(e)
    return getConfig().snapshot()
  })

  ipcMain.handle(IPC.CONFIRM_ACTION, async (e, options: ConfirmDialogOptions): Promise<boolean> => {
    assertTrustedSender(e)
    const win = getWindow()
    if (!win) return false
    const { response } = await dialog.showMessageBox(win, {
      type: 'warning',
      title: options?.title || 'Confirm',
      message: options?.message || '',
      detail: options?.detail,
      buttons: [options?.cancelLabel || 'Cancel', options?.confirmLabel || 'OK'],
      defaultId: 0,
      cancelId: 0,
      noLink: true
    })
    return response === 1
  })

  ipcMain.handle(IPC.SHOW_IN_FOLDER, async (e) => {
    assertTrustedSender(e)
    await shell.openPath(getConfig().get().save_path)
  })

  // Renderer signals "hide now" after its save / close flow has completed.
  ipcMain.on(IPC.HIDE_WINDOW, (e) => {
    assertTrustedSender(e)
    saveGeometry()
    hideWindow()
  })

  ipcMain.on(IPC.QUIT_APP, (e) => {
    assertTrustedSender(e)
    onQuitConfirmed()
  })

  ipcMain.handle(IPC.SAVE_DRAFT, async (e, text: string, notePath: string | null): Promise<void> => {
    assertTrustedSender(e)
    getDraftManager().save(text, notePath)
  })

  ipcMain.handle(IPC.CLEAR_DRAFT, async (e): Promise<void> => {
    assertTrustedSender(e)
    getDraftManager().clear()
  })

  ipcMain.handle(IPC.GET_DRAFT, async (e) => {
    assertTrustedSender(e)
    return getDraftManager().getSnapshot()
  })

  ipcMain.handle(IPC.GET_NOTE_COUNT, async (e): Promise<number> => {
    assertTrustedSender(e)
    return getNoteManager().getNoteCount()
  })

  ipcMain.handle(IPC.GET_NOTES, async (e) => {
    assertTrustedSender(e)
    return getNoteManager().getNotes()
  })

  ipcMain.handle(IPC.LOAD_NOTE, async (e, filepath: string): Promise<string> => {
    assertTrustedSender(e)
    return getNoteManager().load(filepath)
  })

  ipcMain.handle(IPC.UPDATE_NOTE, async (e, filepath: string, text: string): Promise<SaveResult> => {
    assertTrustedSender(e)
    if (typeof text !== 'string') throw new Error('Note content must be a string')
    return getNoteManager().update(filepath, text)
  })

  ipcMain.handle(IPC.DELETE_NOTE, async (e, filepath: string): Promise<boolean> => {
    assertTrustedSender(e)
    return getNoteManager().delete(filepath)
  })

  ipcMain.handle(IPC.SET_THEME, async (e, theme: ThemeName): Promise<void> => {
    assertTrustedSender(e)
    getConfig().set({ theme })
  })
}
