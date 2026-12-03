import { useEffect, useMemo, useState } from 'react'
import { Mail } from 'lucide-react'
import { Button, Field, Modal } from '../kit'
import { Face } from '../faces'
import { Picker, type PickerOption } from '../picker'
import { useBrand } from '../store'
import type { Board, Every, Report } from './model'
import { LayoutPicture } from './pictures-live'
import { withoutWithheld } from './withheld'
import { DASHBOARD_THEMES } from './phase'
import { WEEKDAY, ordinal, whenSaid } from './report-words'

/* -----------------------------------------------------------------------------
   Email report (rollout.ts dashboardReport; owner, 3 Dec 2026: "Yes, Round
   3"). From the dashboard's ⋮: who gets it, how often, on which day, at what
   time and as what, with the email beside the form as it will arrive: its
   subject and the dashboard's own first screen. Cancel and Save schedule; a
   report already scheduled can be stopped from the form.

   The prototype sends nothing: saving keeps the schedule on the dashboard.
   -------------------------------------------------------------------------- */

const EVERY: PickerOption[] = [
  { value: 'day', label: 'Every day' },
  { value: 'week', label: 'Every week' },
  { value: 'month', label: 'Every month' },
]
const DAYS: PickerOption[] = WEEKDAY.map((d, i) => ({ value: String(i + 1), label: d }))
const DATES: PickerOption[] = Array.from({ length: 28 }, (_, i) => ({ value: String(i + 1), label: ordinal(i + 1) }))
const TIMES: PickerOption[] = Array.from({ length: 15 }, (_, i) => {
  const t = `${String(i + 6).padStart(2, '0')}:00`
  return { value: t, label: t }
})
const FORMAT: PickerOption[] = [
  { value: 'pdf', label: 'PDF' },
  { value: 'csv', label: 'CSV' },
]

const FRESH: Report = { every: 'week', day: 1, time: '09:00', to: [], format: 'pdf' }

export function ReportDialog({
  open,
  board,
  onClose,
  onSave,
}: {
  open: boolean
  board: Board
  onClose: () => void
  /** The schedule to keep, or null to stop it. */
  onSave: (report: Report | null) => void
}) {
  const store = useBrand()
  const [r, setR] = useState<Report>(board.report ?? FRESH)
  const [tried, setTried] = useState(false)
  useEffect(() => {
    if (!open) return
    setR(board.report ?? FRESH)
    setTried(false)
  }, [open, board.report])
  const options: PickerOption[] = useMemo(
    () => store.users.map((u) => ({ value: u.id, label: u.name, meta: u.email, art: <Face kind="user" name={u.name} size="sm" decorative /> })),
    [store.users],
  )
  const rows = useMemo(() => withoutWithheld(board.rows), [board.rows])
  const toggle = (id: string) => setR((x) => ({ ...x, to: x.to.includes(id) ? x.to.filter((t) => t !== id) : [...x.to, id] }))
  const missing = r.to.length === 0
  const save = () => {
    setTried(true)
    if (!missing) onSave(r)
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Email report: ${board.name}`}
      width={880}
      footer={
        <>
          <Button variant="neutral" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="brand" onClick={save}>
            Save schedule
          </Button>
        </>
      }
    >
      <div className="bdash-report">
        <div className="bdash-report__form">
          <Field label="Send to">
            <Picker label="Send to" multiple value={r.to} options={options} onChange={toggle} searchable width="fill" size="md" placeholder="Search by name or email" noun="people" invalid={tried && missing} />
            {tried && missing && <p className="bdash-report__why">Choose at least one person</p>}
          </Field>
          <div className="bdash-report__pair">
            <Field label="How often">
              <Picker label="How often" value={r.every} options={EVERY} onChange={(v) => setR((x) => ({ ...x, every: v as Every, day: v === 'month' ? Math.min(x.day, 28) : Math.min(x.day, 7) }))} width="fill" size="md" />
            </Field>
            {r.every !== 'day' && (
              <Field label="On">
                <Picker label="On" value={String(r.day)} options={r.every === 'week' ? DAYS : DATES} onChange={(v) => setR((x) => ({ ...x, day: Number(v) }))} width="fill" size="md" />
              </Field>
            )}
          </div>
          <div className="bdash-report__pair">
            <Field label="At">
              <Picker label="At" value={r.time} options={TIMES} onChange={(v) => setR((x) => ({ ...x, time: v }))} width="fill" size="md" />
            </Field>
            <Field label="As">
              <Picker label="As" value={r.format} options={FORMAT} onChange={(v) => setR((x) => ({ ...x, format: v as Report['format'] }))} width="fill" size="md" />
            </Field>
          </div>
          {board.report && (
            <Button variant="link" onClick={() => onSave(null)}>
              Stop this report
            </Button>
          )}
        </div>
        <figure className="bdash-report__mail" aria-label="The email, as it will arrive">
          <header>
            <span className="bdash-report__mark" aria-hidden>
              <Mail size={16} strokeWidth={1.8} />
            </span>
            <span>
              <b>{`${board.name}: ${r.every === 'day' ? 'today' : r.every === 'week' ? 'this week' : 'this month'}`}</b>
              <span>{whenSaid(r)}</span>
            </span>
            <span className="bdash-report__format">{r.format.toUpperCase()}</span>
          </header>
          <div className="bdash-report__shot">{rows.length > 0 && <LayoutPicture rows={rows} theme={DASHBOARD_THEMES ? board.theme : undefined} />}</div>
        </figure>
      </div>
    </Modal>
  )
}
