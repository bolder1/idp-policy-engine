import { useSyncExternalStore } from 'react'

/* -----------------------------------------------------------------------------
   Today or Proposed: which admin console is drawn, and which Proposed rail sections are folded. Today is the live
   console, untouched. Both are kept in the browser (localStorage), so a demo reopens where it was; every read and
   write is guarded, and anything unreadable falls back to Today and no folds.
   -------------------------------------------------------------------------- */

export type ConsoleVersion = 'today' | 'proposed'

export const CONSOLE_KEY = 'idp.console'
export const FOLDS_KEY = 'idp.consoleRail.folds'

const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

export function readConsoleVersion(): ConsoleVersion {
  try {
    return localStorage.getItem(CONSOLE_KEY) === 'proposed' ? 'proposed' : 'today'
  } catch {
    return 'today'
  }
}

/* What the page reads: the last pick made in this load, else what storage holds. */
let version: ConsoleVersion | null = null
const currentVersion = (): ConsoleVersion => version ?? readConsoleVersion()

export function writeConsoleVersion(v: ConsoleVersion): void {
  try {
    localStorage.setItem(CONSOLE_KEY, v)
  } catch {
    /* Storage blocked: the pick lasts until the page reloads. */
  }
  version = v
  notify()
}

export function useConsoleVersion(): [ConsoleVersion, (v: ConsoleVersion) => void] {
  const v = useSyncExternalStore(subscribe, currentVersion, () => 'today' as const)
  return [v, writeConsoleVersion]
}

/** The sections the rail starts folded, until the admin opens or folds one (E2 metrics: Automation and Libraries were opened
    a few times in the whole round). A stored value, an empty one included, wins. */
export const DEFAULT_FOLDS: readonly string[] = ['automation', 'libraries']

export function readFolds(): string[] {
  try {
    const stored = localStorage.getItem(FOLDS_KEY)
    if (stored === null) return [...DEFAULT_FOLDS]
    const parsed: unknown = JSON.parse(stored)
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : []
  } catch {
    return []
  }
}

/* The folded ids as last written in this load. Kept as one array so the snapshot is stable between renders. */
let folds: string[] | null = null
const currentFolds = (): string[] => (folds ??= readFolds())
const NO_FOLDS: string[] = []

export function writeFolds(ids: string[]): void {
  try {
    localStorage.setItem(FOLDS_KEY, JSON.stringify(ids))
  } catch {
    /* Storage blocked: the folds last until the page reloads. */
  }
  folds = ids
  notify()
}

export function useRailFolds(): [readonly string[], (sectionId: string) => void] {
  const ids = useSyncExternalStore(subscribe, currentFolds, () => NO_FOLDS)
  const toggle = (sectionId: string) =>
    writeFolds(currentFolds().includes(sectionId) ? currentFolds().filter((id) => id !== sectionId) : [...currentFolds(), sectionId])
  return [ids, toggle]
}
