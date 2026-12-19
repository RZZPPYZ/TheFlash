/**
 * Note persistence — migrated from python-legacy/theflash/storage.py.
 *
 * Saves timestamped .md files: YYYY-MM-DD_HH-MM-SS.md
 * Same-second collisions append -2, -3, ... (identical to legacy).
 */

import { promises as fs } from 'fs'
import { join, resolve } from 'path'
import { shell } from 'electron'
import { hasNoteExtension, isInsideDirectory } from './pathSafety'

export interface SaveOutcome {
  path: string
}

function pad(n: number): string {
  return n.toString().padStart(2, '0')
}

/** YYYY-MM-DD_HH-MM-SS — same format as python-legacy format_timestamp(). */
function formatTimestamp(d: Date = new Date()): string {
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` +
    `_${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}`
  )
}

async function ensureDir(dir: string): Promise<void> {
  await fs.mkdir(dir, { recursive: true })
}

async function pathExists(p: string): Promise<boolean> {
  try {
    await fs.access(p)
    return true
  } catch {
    return false
  }
}

const fsSync = require('fs') as typeof import('fs')

export interface NoteSummary {
  filename: string
  date: string
  time: string
  preview: string
  path: string
}

export class NoteManager {
  constructor(private savePath: string) {}

  /** Save text to a new timestamped .md file. Returns the absolute path. */
  async save(text: string): Promise<SaveOutcome> {
    await ensureDir(this.savePath)
    const filepath = await this.newNotePath()
    await fs.writeFile(filepath, text, 'utf-8')
    return { path: filepath }
  }

  /** Update an existing note file in-place. */
  async update(filepath: string, text: string): Promise<SaveOutcome> {
    const target = await this.resolveNotePath(filepath)
    await fs.writeFile(target, text, 'utf-8')
    return { path: filepath }
  }

  /** Count all saved .md files in save_path. */
  getNoteCount(): number {
    try {
      const entries = fsSync.readdirSync(this.savePath, { withFileTypes: true })
      return entries.filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.md')).length
    } catch {
      return 0
    }
  }

  /** List every saved note, newest first, with a short content preview. */
  getNotes(): NoteSummary[] {
    try {
      return fsSync.readdirSync(this.savePath, { withFileTypes: true })
        .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.md'))
        .map((entry) => {
          const f = entry.name
          const full = join(this.savePath, f)
          let preview = ''
          let modifiedAt = 0
          try {
            const stats = fsSync.statSync(full)
            modifiedAt = stats.mtimeMs
            const content = fsSync.readFileSync(full, 'utf-8') as string
            preview = content.replace(/\n/g, ' ').slice(0, 120)
          } catch { /* ignore */ }

          const timestamp = f.match(/^(\d{4}-\d{2}-\d{2})_(\d{2})-(\d{2})-\d{2}/)
          const fallback = new Date(modifiedAt || Date.now())
          const fallbackPad = (n: number) => n.toString().padStart(2, '0')
          const date = timestamp?.[1] ??
            `${fallback.getFullYear()}-${fallbackPad(fallback.getMonth() + 1)}-${fallbackPad(fallback.getDate())}`
          const time = timestamp?.[2] && timestamp[3]
            ? `${timestamp[2]}:${timestamp[3]}`
            : `${fallbackPad(fallback.getHours())}:${fallbackPad(fallback.getMinutes())}`

          return { filename: f, date, time, preview, path: full, modifiedAt }
        })
        .sort((a, b) => b.modifiedAt - a.modifiedAt || b.filename.localeCompare(a.filename))
        .map(({ modifiedAt: _modifiedAt, ...note }) => note)
    } catch {
      return []
    }
  }

  private async newNotePath(): Promise<string> {
    const base = join(this.savePath, `${formatTimestamp()}.md`)
    if (!(await pathExists(base))) return base
    // Collision: append -2, -3, ...
    const stem = formatTimestamp()
    let counter = 2
    for (;;) {
      const candidate = join(this.savePath, `${stem}-${counter}.md`)
      if (!(await pathExists(candidate))) return candidate
      counter++
    }
  }

  async load(filepath: string): Promise<string> {
    return fs.readFile(await this.resolveNotePath(filepath), 'utf-8')
  }

  async delete(filepath: string): Promise<boolean> {
    const target = await this.resolveNotePath(filepath)
    // Moving to the OS trash is recoverable; never unlink a note directly.
    await shell.trashItem(target)
    return true
  }

  /**
   * Resolve a renderer-supplied note path and verify it is a .md file inside
   * the configured notes folder — including after resolving symlinks.
   */
  private async resolveNotePath(filepath: string): Promise<string> {
    if (typeof filepath !== 'string' || filepath.length === 0) {
      throw new Error('Invalid note path')
    }
    const root = resolve(this.savePath)
    const candidate = resolve(filepath)
    if (!hasNoteExtension(candidate) || !isInsideDirectory(root, candidate)) {
      throw new Error(`Refusing to access a file outside the notes folder: ${filepath}`)
    }
    const [realRoot, realCandidate] = await Promise.all([
      fs.realpath(root),
      fs.realpath(candidate)
    ])
    if (!isInsideDirectory(realRoot, realCandidate)) {
      throw new Error(`Refusing to follow a link outside the notes folder: ${filepath}`)
    }
    return candidate
  }
}
