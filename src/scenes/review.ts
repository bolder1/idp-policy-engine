import { useState } from 'react'

import type { Frame } from './catalogue'

/* The owner's marks on the scenes page: approved or needs work, and a note,
   per frame. Kept in this browser under the page's own key, so nothing the
   console reads changes. "Copy notes" puts every marked frame on the
   clipboard as plain lines, to paste back into the session. */

export type Mark = 'approved' | 'work'
export interface FrameReview {
  mark: Mark | null
  note: string
}

const KEY = 'idp.scenes-review'

function read(): Record<string, FrameReview> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, FrameReview>
  } catch {
    return {}
  }
}

export function useReview() {
  const [marks, setMarks] = useState<Record<string, FrameReview>>(read)
  const [copied, setCopied] = useState(false)
  const set = (id: string, patch: Partial<FrameReview>) => {
    setMarks((m) => {
      const was: FrameReview = m[id] ?? { mark: null, note: '' }
      const next = { ...m, [id]: { ...was, ...patch } }
      localStorage.setItem(KEY, JSON.stringify(next))
      return next
    })
    setCopied(false)
  }
  const copy = (frames: Frame[]) => {
    const lines = frames.flatMap((f, i) => {
      const r = marks[f.id]
      if (!r || (!r.mark && !r.note.trim())) return []
      const mark = r.mark === 'approved' ? 'Approved' : r.mark === 'work' ? 'Needs work' : 'Note'
      return [`${i + 1}. ${f.title} — ${mark}${r.note.trim() ? `: ${r.note.trim()}` : ''}`]
    })
    void navigator.clipboard?.writeText(lines.length ? lines.join('\n') : 'No notes yet.')
    setCopied(true)
  }
  return { marks, set, copy, copied }
}
