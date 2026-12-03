import { useEffect, useMemo, useState } from 'react'
import { X } from 'lucide-react'
import { Button, Field, IconButton, Modal } from '../kit'
import { Face } from '../faces'
import { Picker, type PickerOption } from '../picker'
import { useBrand } from '../store'
import type { Access, Board, ShareEntry } from './model'

/* -----------------------------------------------------------------------------
   Share a dashboard (rollout.ts dashboardShare; owner, 3 Dec 2026: "Yes,
   Round 3"). From the dashboard's ⋮: people from the directory, each with Can
   view or Can edit, under the owner. Cancel and Save, nothing more (popups two
   buttons at most, 23 Oct 2026).
   -------------------------------------------------------------------------- */

const ACCESS: PickerOption[] = [
  { value: 'view', label: 'Can view' },
  { value: 'edit', label: 'Can edit' },
]

export function ShareDialog({ open, board, onClose, onSave }: { open: boolean; board: Board; onClose: () => void; onSave: (shared: ShareEntry[]) => void }) {
  const store = useBrand()
  const [list, setList] = useState<ShareEntry[]>(board.shared ?? [])
  /* Each opening starts from what is saved. */
  useEffect(() => {
    if (open) setList(board.shared ?? [])
  }, [open, board.shared])
  const people = useMemo(() => new Map(store.users.map((u) => [u.id, u])), [store.users])
  const options: PickerOption[] = useMemo(
    () =>
      store.users
        .filter((u) => !list.some((s) => s.userId === u.id))
        .map((u) => ({ value: u.id, label: u.name, meta: u.email, art: <Face kind="user" name={u.name} size="sm" decorative /> })),
    [store.users, list],
  )
  const add = (id: string) => setList((l) => (l.some((s) => s.userId === id) ? l : [...l, { userId: id, access: 'view' }]))
  const set = (id: string, access: Access) => setList((l) => l.map((s) => (s.userId === id ? { ...s, access } : s)))
  const drop = (id: string) => setList((l) => l.filter((s) => s.userId !== id))

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Share ${board.name}`}
      width={560}
      footer={
        <>
          <Button variant="neutral" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="brand" onClick={() => onSave(list)}>
            Save
          </Button>
        </>
      }
    >
      <div className="bdash-share">
        <Field label="Add people">
          <Picker label="Add people" value={null} options={options} onChange={add} searchable width="fill" size="md" placeholder="Search by name or email" noun="people" />
        </Field>
        <ul className="bdash-share__list" aria-label="People with access">
          <li>
            <Face kind="user" name="You" size="sm" decorative />
            <span className="bdash-share__who">
              <b>You</b>
            </span>
            <span className="bdash-share__role">Owner</span>
          </li>
          {list.map((s) => {
            const u = people.get(s.userId)
            if (!u) return null
            return (
              <li key={s.userId}>
                <Face kind="user" name={u.name} size="sm" decorative />
                <span className="bdash-share__who">
                  <b>{u.name}</b>
                  <span>{u.email}</span>
                </span>
                <Picker label={`Access for ${u.name}`} value={s.access} options={ACCESS} onChange={(v) => set(s.userId, v as Access)} />
                <IconButton icon={X} label={`Remove ${u.name}`} tone="ghost" size="sm" onClick={() => drop(s.userId)} />
              </li>
            )
          })}
        </ul>
      </div>
    </Modal>
  )
}
