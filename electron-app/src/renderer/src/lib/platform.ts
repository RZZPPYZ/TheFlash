/** Platform-aware shortcut labels for the renderer. */

export const isMac = navigator.userAgent.includes('Macintosh')

/** The primary modifier shown in shortcut hints (Ctrl on Windows, Cmd on macOS). */
export const MOD_KEY = isMac ? 'Cmd' : 'Ctrl'
