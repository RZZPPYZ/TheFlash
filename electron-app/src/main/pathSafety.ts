import { isAbsolute, relative, sep } from 'path'

/** True only when `candidate` is a non-empty path strictly inside `root`. */
export function isInsideDirectory(root: string, candidate: string): boolean {
  const rel = relative(root, candidate)
  return rel !== '' && rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel)
}

export function hasNoteExtension(filepath: string): boolean {
  return filepath.toLowerCase().endsWith('.md')
}
