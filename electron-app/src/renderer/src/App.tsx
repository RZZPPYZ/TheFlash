import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import TitleBar from './components/TitleBar'
import Editor, { type EditorHandle } from './components/Editor'
import StatusBar from './components/StatusBar'
import NoteSidebar from './components/NoteSidebar'
import { flash } from './lib/ipc'
import type {
  AppConfig,
  ConfirmDialogOptions,
  NoteSummary,
  SaveResult,
  ThemeName
} from '../../shared/types'

const MarkdownPreview = lazy(() => import('./components/MarkdownPreview'))

interface AppCommands {
  saveKeep: () => Promise<boolean>
  saveAndClose: () => Promise<void>
  newNote: () => Promise<void>
  mergeSelected: () => void
  toggleSidebar: () => void
  togglePreview: () => void
  close: () => Promise<boolean>
  quit: () => Promise<void>
}

export default function App(): JSX.Element {
  const [text, setText] = useState('')
  const [modified, setModified] = useState(false)
  const [saving, setSaving] = useState(false)
  const [savedFlash, setSavedFlash] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [theme, setTheme] = useState<'dark' | 'light'>('dark')
  const [isDraft, setIsDraft] = useState(false)
  const [noteCount, setNoteCount] = useState(0)
  const [notes, setNotes] = useState<NoteSummary[]>([])
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [previewMode, setPreviewMode] = useState(false)
  const [currentNotePath, setCurrentNotePath] = useState<string | null>(null)
  const [fontSize, setFontSize] = useState(() => {
    const saved = localStorage.getItem('theflash-fontsize')
    return saved ? parseInt(saved, 10) : 13
  })
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set())
  const editorRef = useRef<EditorHandle>(null)
  const savedFlashTimer = useRef<number | null>(null)
  const draftTimerRef = useRef<number | null>(null)
  const savingRef = useRef(false)
  const textRef = useRef(text)
  const currentPathRef = useRef(currentNotePath)
  const commandsRef = useRef<AppCommands | null>(null)
  textRef.current = text
  currentPathRef.current = currentNotePath

  useEffect(() => {
    flash.getConfig().then((cfg: AppConfig) => setTheme(cfg.theme))
  }, [])

  function refreshNotes(openSidebar = false): void {
    void Promise.all([flash.getNoteCount(), flash.getNotes()]).then(([count, nextNotes]) => {
      setNoteCount(count)
      setNotes(nextNotes)
      if (openSidebar && nextNotes.length > 0) {
        setSidebarOpen(true)
      }
    })
  }

  useEffect(() => {
    refreshNotes(true)
  }, [])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    document.documentElement.setAttribute('data-color-mode', theme)
  }, [theme])

  useEffect(() => {
    let cancelled = false
    void flash.getDraft().then((draft) => {
      if (cancelled || !draft) return
      setText(draft.text)
      setModified(true)
      setIsDraft(draft.notePath === null)
      setSavedFlash(false)
      setCurrentNotePath(draft.notePath)
      setPreviewMode(false)
      refreshNotes(true)
    })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const offNew = flash.onRequestNewNote(() => {
      void commandsRef.current?.newNote()
    })
    const offClose = flash.onRequestClose(() => {
      void commandsRef.current?.close()
    })
    const offQuit = flash.onRequestQuit(() => {
      void commandsRef.current?.quit()
    })
    const offFocus = flash.onFocusEditor(() => {
      focusEditor()
    })
    return () => {
      offNew()
      offClose()
      offQuit()
      offFocus()
    }
  }, [])

  useEffect(() => {
    if (notes.length > 0) setSidebarOpen(true)
  }, [notes.length])

  // Ctrl/Cmd+scroll to zoom font size.
  useEffect(() => {
    function onWheel(e: WheelEvent): void {
      if (!(e.ctrlKey || e.metaKey)) return
      e.preventDefault()
      setFontSize((prev) => {
        const next = e.deltaY < 0 ? prev + 1 : prev - 1
        const clamped = Math.max(9, Math.min(32, next))
        localStorage.setItem('theflash-fontsize', String(clamped))
        return clamped
      })
    }
    window.addEventListener('wheel', onWheel, { passive: false })
    return () => window.removeEventListener('wheel', onWheel)
  }, [])

  function focusEditor(): void {
    requestAnimationFrame(() => editorRef.current?.editor.current?.view?.focus())
  }

  function cancelDraftTimer(): void {
    if (draftTimerRef.current) {
      window.clearTimeout(draftTimerRef.current)
      draftTimerRef.current = null
    }
  }

  function clearSavedDraft(): void {
    cancelDraftTimer()
    void flash.clearDraft()
  }

  function handleChange(v: string): void {
    textRef.current = v
    setText(v)
    setModified(true)
    setIsDraft(false)
    if (errorMessage) setErrorMessage(null)
    cancelDraftTimer()
    draftTimerRef.current = window.setTimeout(() => {
      draftTimerRef.current = null
      if (v.trim()) {
        void flash.saveDraft(v, currentPathRef.current)
      } else {
        void flash.clearDraft()
      }
    }, 1500)
  }

  function showSavedFlash(): void {
    setSavedFlash(true)
    if (savedFlashTimer.current) window.clearTimeout(savedFlashTimer.current)
    savedFlashTimer.current = window.setTimeout(() => setSavedFlash(false), 1200)
  }

  function reportError(context: string, error: unknown): void {
    console.error(`[${context}] failed:`, error)
    const detail = error instanceof Error ? error.message : String(error)
    setErrorMessage(detail ? `${context}: ${detail}` : context)
  }

  async function askConfirm(options: ConfirmDialogOptions): Promise<boolean> {
    try {
      return await flash.confirmAction(options)
    } catch (e) {
      reportError('Could not open the confirmation dialog', e)
      return false
    }
  }

  /**
   * Save the current buffer. If the user types while an async save is running,
   * leave the newer text marked as modified instead of marking it saved.
   */
  async function persistCurrent(force = false): Promise<boolean> {
    if (savingRef.current) return false
    if (!force && !modified) return true

    const snapshot = textRef.current
    savingRef.current = true
    setSaving(true)
    try {
      let result: SaveResult | null = null
      if (currentNotePath) {
        result = await flash.updateNote(currentNotePath, snapshot)
      } else if (snapshot.trim()) {
        result = await flash.saveNote(snapshot)
        if (result) {
          currentPathRef.current = result.path
          setCurrentNotePath(result.path)
        }
      }

      if (textRef.current === snapshot) {
        setModified(false)
        setIsDraft(false)
        clearSavedDraft()
        setErrorMessage(null)
      }
      refreshNotes()
      if (result) showSavedFlash()
      return true
    } catch (e) {
      reportError('Save failed', e)
      return false
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  /** Save before switching/new/merge/close; abort if the text changed mid-save. */
  async function saveBeforeTransition(): Promise<boolean> {
    const snapshot = textRef.current
    const ok = await persistCurrent()
    return ok && textRef.current === snapshot
  }

  /** Save: update existing note in-place, or create new if none tracked. */
  async function doSaveKeep(): Promise<boolean> {
    return persistCurrent(true)
  }

  /** Save note and close window. */
  async function doSaveAndClose(): Promise<void> {
    if (!(await saveBeforeTransition())) return
    window.setTimeout(() => flash.hideWindow(), 450)
  }

  async function doNew(): Promise<void> {
    if (!(await saveBeforeTransition())) return
    clearSavedDraft()
    textRef.current = ''
    setText('')
    setModified(false)
    setIsDraft(false)
    setSavedFlash(false)
    currentPathRef.current = null
    setCurrentNotePath(null)
    setPreviewMode(false)
    setErrorMessage(null)
    refreshNotes()
    focusEditor()
  }

  /** Close flow: auto-save current text, then hide only if saving succeeded. */
  async function handleClose(): Promise<boolean> {
    if (!(await saveBeforeTransition())) return false
    setErrorMessage(null)
    flash.hideWindow()
    return true
  }

  /** Quit flow: save first; the main process exits only after this succeeds. */
  async function handleQuit(): Promise<void> {
    if (!(await saveBeforeTransition())) return
    flash.quitApp()
  }

  function toggleSidebar(): void {
    if (!sidebarOpen) {
      refreshNotes()
    }
    setSidebarOpen((v) => !v)
  }

  function toggleTheme(): void {
    const next: ThemeName = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    void flash.setTheme(next)
  }

  function handlePreviewModeChange(preview: boolean): void {
    setPreviewMode(preview)
    if (!preview) {
      focusEditor()
    }
  }

  function togglePreviewMode(): void {
    setPreviewMode((current) => {
      const next = !current
      if (!next) {
        focusEditor()
      }
      return next
    })
  }

  async function handleSelectNote(note: NoteSummary, content: string): Promise<void> {
    if (!(await saveBeforeTransition())) return
    clearSavedDraft()
    textRef.current = content
    setText(content)
    setModified(false)
    setIsDraft(false)
    currentPathRef.current = note.path
    setCurrentNotePath(note.path)
    setErrorMessage(null)
    focusEditor()
  }

  async function handleDeleteNote(filepath: string): Promise<void> {
    if (savingRef.current) return
    const filename = filepath.split(/[\\/]/).pop() || filepath
    const confirmed = await askConfirm({
      title: 'Move note to Trash',
      message: `Move "${filename}" to the system Trash?`,
      detail: 'You can restore it from the Trash if you change your mind. Unsaved changes to this note are saved first.',
      confirmLabel: 'Move to Trash'
    })
    if (!confirmed) return

    const isCurrent = currentNotePath === filepath
    if (isCurrent && modified) {
      if (!(await saveBeforeTransition())) return
    }

    try {
      await flash.deleteNote(filepath)
    } catch (e) {
      reportError('Could not move note to Trash', e)
      return
    }

    if (isCurrent) {
      clearSavedDraft()
      textRef.current = ''
      setText('')
      setModified(false)
      setIsDraft(false)
      currentPathRef.current = null
      setCurrentNotePath(null)
    }
    setSelectedPaths((prev) => {
      const next = new Set(prev)
      next.delete(filepath)
      return next
    })
    setErrorMessage(null)
    refreshNotes()
  }

  async function handleMergeNotes(selectedNotes: NoteSummary[]): Promise<void> {
    if (selectedNotes.length < 2 || savingRef.current) return
    const confirmed = await askConfirm({
      title: 'Merge notes',
      message: `Merge ${selectedNotes.length} notes into a new note?`,
      detail: 'A new merged note will be created. The original notes will be moved to the system Trash and can be restored from there.',
      confirmLabel: 'Merge notes'
    })
    if (!confirmed) return
    if (!(await saveBeforeTransition())) return

    savingRef.current = true
    setSaving(true)
    try {
      const contents = await Promise.all(selectedNotes.map((n) => flash.loadNote(n.path)))
      const merged = contents
        .map((content) => content.replace(/\r\n?/g, '\n').trimEnd())
        .join('\n\n---\n\n')
      // Save merged content as a new note.
      const result = await flash.saveNote(merged)
      if (!result) {
        setErrorMessage('Merge failed: the merged note is empty.')
        return
      }

      // Originals go to the system Trash (recoverable), one at a time.
      let failed = 0
      for (const note of selectedNotes) {
        try {
          await flash.deleteNote(note.path)
        } catch (e) {
          failed += 1
          console.error('[merge-trash] failed:', e)
        }
      }

      clearSavedDraft()
      textRef.current = merged
      setText(merged)
      setModified(false)
      setIsDraft(false)
      currentPathRef.current = result.path
      setCurrentNotePath(result.path)
      setSelectedPaths(new Set())
      refreshNotes()
      focusEditor()
      if (failed > 0) {
        setErrorMessage(`Merged note saved, but ${failed} original note(s) could not be moved to Trash.`)
      } else {
        setErrorMessage(null)
      }
    } catch (e) {
      reportError('Merge failed', e)
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  commandsRef.current = {
    saveKeep: doSaveKeep,
    saveAndClose: doSaveAndClose,
    newNote: doNew,
    mergeSelected: () => {
      if (selectedPaths.size >= 2) {
        const selected = notes.filter((n) => selectedPaths.has(n.path))
        void handleMergeNotes(selected)
      }
    },
    toggleSidebar,
    togglePreview: togglePreviewMode,
    close: handleClose,
    quit: handleQuit
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent): void {
      const commands = commandsRef.current
      if (!commands) return
      const mod = e.ctrlKey || e.metaKey
      if (mod && (e.key === 's' || e.key === 'S')) {
        e.preventDefault()
        void commands.saveKeep()
      } else if (mod && e.key === 'Enter') {
        e.preventDefault()
        void commands.saveAndClose()
      } else if (mod && (e.key === 'n' || e.key === 'N')) {
        e.preventDefault()
        void commands.newNote()
      } else if (mod && (e.key === 'e' || e.key === 'E')) {
        e.preventDefault()
        commands.mergeSelected()
      } else if (mod && e.shiftKey && (e.key === 'h' || e.key === 'H')) {
        e.preventDefault()
        commands.toggleSidebar()
      } else if (mod && e.shiftKey && (e.key === 'p' || e.key === 'P')) {
        e.preventDefault()
        commands.togglePreview()
      } else if (e.key === 'Escape') {
        e.preventDefault()
        void commands.close()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])

  return (
    <div className="flex h-screen flex-col bg-base-900">
      <TitleBar
        modified={modified}
        isDraft={isDraft}
        theme={theme}
        previewMode={previewMode}
        onPreviewModeChange={handlePreviewModeChange}
        onToggleTheme={toggleTheme}
        onClose={() => void handleClose()}
      />
      {errorMessage && (
        <div
          role="alert"
          className={`flex shrink-0 items-start justify-between gap-2 border-b px-3 py-2 text-xs ${
            theme === 'dark'
              ? 'border-danger/40 bg-danger/15 text-red-300'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          <span className="min-w-0 break-words">{errorMessage}</span>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className={`shrink-0 rounded px-1.5 py-0.5 font-medium ${
              theme === 'dark' ? 'hover:bg-danger/20' : 'hover:bg-red-100'
            }`}
          >
            Dismiss
          </button>
        </div>
      )}
      <div className="flex flex-1 min-h-0">
        <NoteSidebar
          notes={notes}
          open={sidebarOpen}
          onToggle={toggleSidebar}
          onSelectNote={handleSelectNote}
          onDeleteNote={handleDeleteNote}
          onMergeNotes={handleMergeNotes}
          onSelectionChange={setSelectedPaths}
          currentNotePath={currentNotePath}
          selectedPaths={selectedPaths}
          theme={theme}
        />
        {previewMode ? (
          <Suspense
            fallback={
              <div className={`grid min-w-0 flex-1 place-items-center text-xs ${
                theme === 'dark' ? 'bg-base-800 text-ink-500' : 'bg-white text-zinc-400'
              }`}>
                Loading preview...
              </div>
            }
          >
            <MarkdownPreview value={text} theme={theme} />
          </Suspense>
        ) : (
          <Editor value={text} onChange={handleChange} editorRef={editorRef} theme={theme} fontSize={fontSize} />
        )}
      </div>
      <StatusBar
        text={text}
        saving={saving}
        savedFlash={savedFlash}
        theme={theme}
        noteCount={noteCount}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={toggleSidebar}
        onSave={() => void doSaveKeep()}
        onNew={() => void doNew()}
        onCancel={() => void handleClose()}
        onOpenFolder={() => void flash.showInFolder()}
      />
    </div>
  )
}
