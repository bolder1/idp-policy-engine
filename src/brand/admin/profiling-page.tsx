import { useState } from 'react'
import { ClipboardList, Pencil, Plus, Trash2 } from 'lucide-react'

import { Badge, Button, IconButton, Toggle } from '../kit'
import { Picker } from '../picker'
import { useBrand } from '../store'
import { AdminList } from './AdminList'
import { editDelete, useDelete } from './list-actions'
import { FormRow, FormSlider, TextRow } from './FormSlider'
import { profileFields } from './seed'
import { progressiveProfiles, type ProgressiveProfile, type ProfilingQuestion } from './seed2'

/* -----------------------------------------------------------------------------
   Users > Progressive profiling (the live "View Progressive Profiles", read 26 Nov 2026). The live add form is a page
   of its own; here it is the console's slider, wide enough for the questions' three columns. Its columns are the
   live table's, less "Break off days", which no field of the form sets.
   -------------------------------------------------------------------------- */

const POSITIONS = Array.from({ length: 20 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))
const yesNo = (v: boolean) => (v ? 'Yes' : 'No')

const blank = (): Omit<ProgressiveProfile, 'id'> => ({
  name: '',
  heading: '',
  maxPrompt: 3,
  skippable: false,
  preference: progressiveProfiles.all().length + 1,
  afterSignUp: false,
  enabled: false,
  questions: [],
})

export function ProgressiveProfilingPage() {
  const store = useBrand()
  const rows = progressiveProfiles.use()
  const [editing, setEditing] = useState<ProgressiveProfile | Omit<ProgressiveProfile, 'id'> | null>(null)
  const del = useDelete(progressiveProfiles, (p) => p.name, 'profile')

  return (
    <AdminList
      table="progressive-profiling"
      title="Progressive profiling"
      rows={rows}
      noun="progressive profiles"
      name={(p) => p.name}
      search={{ placeholder: 'Search progressive profiles', text: (p) => `${p.name} ${p.heading}` }}
      columns={[
        {
          id: 'name',
          label: 'Progressive profile name',
          sort: (a, b) => a.name.localeCompare(b.name),
          cell: (p) => (
            <button type="button" className="btable__link" onClick={() => setEditing(p)}>
              {p.name}
            </button>
          ),
        },
        { id: 'heading', label: 'Profile heading', muted: true, cell: (p) => p.heading },
        { id: 'max', label: 'Max prompt', muted: true, sort: (a, b) => a.maxPrompt - b.maxPrompt, cell: (p) => p.maxPrompt },
        { id: 'skip', label: 'Skippable', muted: true, cell: (p) => yesNo(p.skippable) },
        { id: 'after', label: 'Show after sign-up', muted: true, cell: (p) => yesNo(p.afterSignUp) },
        { id: 'status', label: 'Status', cell: (p) => <Badge tone={p.enabled ? 'positive' : 'neutral'}>{p.enabled ? 'Enabled' : 'Disabled'}</Badge> },
      ]}
      menu={() => editDelete(Pencil, Trash2)}
      onMenu={(p, id) => (id === 'edit' ? setEditing(p) : del.ask(p))}
      add={{ label: 'Add progressive profile', run: () => setEditing(blank()) }}
      empty={{ icon: ClipboardList, title: 'No progressive profiles yet' }}
    >
      <ProfilingForm
        profile={editing}
        onClose={() => setEditing(null)}
        onSaved={(p) => {
          store.showToast(`${p.name} saved.`)
          setEditing(null)
        }}
      />
      {del.dialog}
    </AdminList>
  )
}

function ProfilingForm({
  profile,
  onClose,
  onSaved,
}: {
  profile: ProgressiveProfile | Omit<ProgressiveProfile, 'id'> | null
  onClose: () => void
  onSaved: (p: ProgressiveProfile) => void
}) {
  const [seed, setSeed] = useState(profile)
  const [draft, setDraft] = useState<Omit<ProgressiveProfile, 'id'> & { id?: string }>(profile ?? blank())
  const [tried, setTried] = useState(false)
  if (profile !== seed) {
    setSeed(profile)
    if (profile) {
      setDraft(profile)
      setTried(false)
    }
  }
  /* The attributes a question can fill: every profile field but the password and the ones sign-up already asks. */
  const fields = profileFields.use().filter((f) => !f.secret && !(f.builtIn && f.required))
  const set = (p: Partial<ProgressiveProfile>) => setDraft((d) => ({ ...d, ...p }))
  const setQ = (i: number, p: Partial<ProfilingQuestion>) => set({ questions: draft.questions.map((q, j) => (j === i ? { ...q, ...p } : q)) })
  const dirty = !!profile && JSON.stringify(profile) !== JSON.stringify(draft)
  const whole = (v: number, lo: number) => Number.isInteger(v) && v >= lo
  const errors = {
    name: !draft.name.trim() ? 'Enter a profiling name.' : null,
    heading: !draft.heading.trim() ? 'Enter a profiling heading.' : null,
    maxPrompt: !whole(draft.maxPrompt, 1) ? 'Enter a whole number, 1 or more.' : null,
    preference: !whole(draft.preference, 1) ? 'Enter a whole number, 1 or more.' : null,
    questions:
      draft.questions.length === 0
        ? 'Add at least one question.'
        : draft.questions.some((q) => !q.question.trim() || !q.field)
          ? 'Each question needs its words and an attribute.'
          : null,
  }
  const show = (k: keyof typeof errors) => (tried ? errors[k] : null)

  const save = (): boolean => {
    if (Object.values(errors).some(Boolean)) {
      setTried(true)
      return false
    }
    const clean = { ...draft, name: draft.name.trim(), heading: draft.heading.trim() }
    const saved = clean.id ? (progressiveProfiles.update(clean as ProgressiveProfile), clean as ProgressiveProfile) : progressiveProfiles.add(clean)
    onSaved(saved)
    return true
  }

  return (
    <FormSlider
      open={!!profile}
      title={draft.id ? `Edit ${seed?.name ?? 'profile'}` : 'Add progressive profile'}
      dirty={dirty}
      onClose={onClose}
      onSave={save}
      width={720}
    >
      <TextRow label="Profiling name" required value={draft.name} onChange={(name) => set({ name })} error={show('name')} />
      <TextRow
        label="Profiling heading"
        required
        value={draft.heading}
        placeholder="Please complete your profile"
        tip="The title users see over the questions."
        onChange={(heading) => set({ heading })}
        error={show('heading')}
      />
      <TextRow
        label="Maximum prompt for profile"
        required
        type="number"
        value={String(draft.maxPrompt)}
        tip="How many times a user is asked before the profile stops asking."
        onChange={(v) => set({ maxPrompt: Number(v) })}
        error={show('maxPrompt')}
      />
      <TextRow
        label="Preference number"
        required
        type="number"
        value={String(draft.preference)}
        tip="Which profile is asked first when more than one applies. 1 is first."
        onChange={(v) => set({ preference: Number(v) })}
        error={show('preference')}
      />
      <FormRow label="Is skippable" toggle tip="Users can close the questions and answer later.">
        <Toggle checked={draft.skippable} onChange={(skippable) => set({ skippable })} label="Is skippable" />
      </FormRow>
      <FormRow label="Show profile after sign-up" toggle tip="Asked straight after a user registers.">
        <Toggle checked={draft.afterSignUp} onChange={(afterSignUp) => set({ afterSignUp })} label="Show profile after sign-up" />
      </FormRow>
      <FormRow label="Is enabled" toggle>
        <Toggle checked={draft.enabled} onChange={(enabled) => set({ enabled })} label="Is enabled" />
      </FormRow>

      <FormRow label="Questions and attributes" required error={show('questions')}>
        <div className="badm__qs">
          {draft.questions.length > 0 && (
            <div className="badm__qrow badm__qhead" aria-hidden>
              <span>Asked question</span>
              <span>miniOrange attribute</span>
              <span>Position</span>
              <span />
            </div>
          )}
          {draft.questions.map((q, i) => (
            <div key={i} className="badm__qrow">
              <input aria-label={`Question ${i + 1}`} placeholder="Question" value={q.question} onChange={(e) => setQ(i, { question: e.target.value })} />
              <Picker
                label={`Question ${i + 1} attribute`}
                width="fill"
                size="md"
                placeholder="Select attribute"
                value={q.field || null}
                options={fields.map((f) => ({ value: f.id, label: f.name }))}
                onChange={(field) => setQ(i, { field })}
              />
              <Picker
                label={`Question ${i + 1} position`}
                width="fill"
                size="md"
                value={String(q.position)}
                options={POSITIONS}
                onChange={(v) => setQ(i, { position: Number(v) })}
              />
              <IconButton icon={Trash2} label={`Remove question ${i + 1}`} onClick={() => set({ questions: draft.questions.filter((_, j) => j !== i) })} />
            </div>
          ))}
          <span>
            <Button
              variant="link"
              icon={Plus}
              onClick={() => set({ questions: [...draft.questions, { question: '', field: '', position: draft.questions.length + 1 }] })}
            >
              Add question
            </Button>
          </span>
        </div>
      </FormRow>
    </FormSlider>
  )
}
