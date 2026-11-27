import { useState } from 'react'
import type { LucideIcon } from 'lucide-react'

import { Confirm, type MenuItem } from '../kit'
import { useBrand } from '../store'
import type { Collection } from './collection'

/* --- Delete, with its confirm and Undo ------------------------------------------------------------------------- */

/** Delete a row: the kit's Confirm asks (red only there), the toast offers Undo. Returns the ask and its dialog. */
export function useDelete<T extends { id: string }>(list: Collection<T>, name: (row: T) => string, noun: string) {
  const store = useBrand()
  const [asking, setAsking] = useState<T | null>(null)
  const dialog = (
    <Confirm
      open={!!asking}
      onClose={() => setAsking(null)}
      tone="removed"
      title={asking ? `Delete ${name(asking)}?` : `Delete ${noun}`}
      confirmLabel="Delete"
      onConfirm={() => {
        if (!asking) return
        const before = list.remove([asking.id])
        store.showToast(`${name(asking)} deleted.`, { label: 'Undo', run: () => list.restore(before) }, { tone: 'removed' })
        setAsking(null)
      }}
    />
  )
  return { ask: setAsking, dialog }
}

/** The ⋯ items most rows carry, in the live console's order: Edit, then Delete under a rule. */
export function editDelete(editIcon: LucideIcon, deleteIcon: LucideIcon, opts: { edit?: boolean; remove?: boolean } = {}): MenuItem[] {
  return [
    ...(opts.edit === false ? [] : [{ id: 'edit', label: 'Edit', icon: editIcon }]),
    ...(opts.remove === false ? [] : [{ id: 'delete', label: 'Delete', icon: deleteIcon, danger: true, divide: opts.edit !== false }]),
  ]
}
