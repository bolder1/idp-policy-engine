import { useSyncExternalStore } from 'react'

/* -----------------------------------------------------------------------------
   The admin pages' seed data, held outside the main store (store.tsx).

   Each page owns a list (`collection`) or one settings record (`record`), seeded from its own file and kept in memory
   until a reload, as everything else in the prototype is. A module-level store read with useSyncExternalStore, the
   shape migrate/experience.ts already uses: a page re-renders when its own data changes and nothing else does.
   -------------------------------------------------------------------------- */

type Listener = () => void

function signal() {
  const listeners = new Set<Listener>()
  return {
    subscribe: (fn: Listener) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    emit: () => listeners.forEach((fn) => fn()),
  }
}

export interface Collection<T extends { id: string }> {
  /** The list, for a component: it re-renders on every change. */
  use: () => readonly T[]
  /** The list now, outside a render. */
  all: () => readonly T[]
  /** Adds a row and gives it an id nothing else has. */
  add: (row: Omit<T, 'id'>) => T
  update: (row: T) => void
  /** Takes rows out and returns the list as it was, for an Undo. */
  remove: (ids: readonly string[]) => readonly T[]
  /** Puts a list back as it was (an Undo). */
  restore: (rows: readonly T[]) => void
}

export function collection<T extends { id: string }>(prefix: string, seed: readonly T[]): Collection<T> {
  let rows: readonly T[] = seed
  let next = seed.length + 1
  const { subscribe, emit } = signal()
  const set = (v: readonly T[]) => {
    rows = v
    emit()
  }
  return {
    use: () => useSyncExternalStore(subscribe, () => rows, () => rows),
    all: () => rows,
    add: (row) => {
      let id = `${prefix}-${next++}`
      while (rows.some((r) => r.id === id)) id = `${prefix}-${next++}`
      const made = { ...row, id } as T
      set([...rows, made])
      return made
    },
    update: (row) => set(rows.map((r) => (r.id === row.id ? row : r))),
    remove: (ids) => {
      const before = rows
      set(rows.filter((r) => !ids.includes(r.id)))
      return before
    },
    restore: (v) => set(v),
  }
}

export interface SettingRecord<T> {
  use: () => T
  get: () => T
  set: (v: T) => void
}

/** One settings record: a page with a form and a Save rather than a list. */
export function record<T>(seed: T): SettingRecord<T> {
  let value = seed
  const { subscribe, emit } = signal()
  return {
    use: () => useSyncExternalStore(subscribe, () => value, () => value),
    get: () => value,
    set: (v) => {
      value = v
      emit()
    },
  }
}
