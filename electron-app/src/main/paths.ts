/**
 * Platform-neutral path helpers.
 *
 * Notes default to <Documents>/TheFlash_Notes on every platform:
 *   Windows → %USERPROFILE%/Documents/TheFlash_Notes
 *   macOS   → ~/Documents/TheFlash_Notes
 *
 * The config file itself lives under app.getPath('appData') + /TheFlash.
 */

import { app } from 'electron'
import { join } from 'path'

export function getDefaultSavePath(): string {
  return join(app.getPath('documents'), 'TheFlash_Notes')
}
