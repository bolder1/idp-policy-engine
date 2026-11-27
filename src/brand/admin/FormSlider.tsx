import { useId, type ReactNode } from 'react'

import { Drawer, TipDot } from '../kit'
import { useLeaveGuard } from '../leave-guard'
import { SliderActions } from '../screens/select-rows'

/* -----------------------------------------------------------------------------
   The copied admin pages' add and edit form: a right slider, never a centred dialog (owner, Sep 2026: "the console
   mostly uses the slider"). Fields stack, label over control (16 Sep), on the method forms' classes
   (method-forms.css `.bmc__*`) so a field here looks like every other slider's.

   The footer is the sliders' own (`SliderActions`): Cancel and the save, or, where the live console offers "Save and
   Add Another", that in Cancel's place, so it stays two buttons (23 Oct). Save is never disabled: pressing it with a
   problem shows the problem under its field. Closing with typed changes asks first (the leave guard).
   -------------------------------------------------------------------------- */

export function FormSlider({
  open,
  title,
  caption,
  dirty,
  onClose,
  onSave,
  saveLabel = 'Save',
  another,
  width = 560,
  children,
}: {
  open: boolean
  title: string
  caption?: string
  /** Typed changes: closing asks before they are lost. */
  dirty: boolean
  onClose: () => void
  /** Saves and says whether it did (false: a problem is now shown under its field). */
  onSave: () => boolean
  saveLabel?: string
  /** "Save and add another": saves, then empties the form for the next one. */
  another?: () => void
  width?: number
  children: ReactNode
}) {
  const confirmLeave = useLeaveGuard({ dirty: open && dirty, save: onSave, saveLabel })
  return (
    <Drawer
      open={open}
      onClose={() => confirmLeave(onClose)}
      title={title}
      caption={caption}
      width={width}
      actions={
        <SliderActions
          onCancel={onClose}
          primary={{ label: saveLabel, run: () => void onSave() }}
          another={another ? { label: 'Save and add another', run: another } : null}
        />
      }
    >
      <div className="bmc__fields">{children}</div>
    </Drawer>
  )
}

/** One field: label over control, the problem under it. A control that names itself (a picker, a switch) gets its
 *  label as text rather than a `<label>` pointing at nothing. */
export function FormRow({
  label,
  htmlFor,
  required,
  tip,
  error,
  toggle,
  children,
}: {
  label: string
  htmlFor?: string
  required?: boolean
  tip?: string
  error?: string | null
  /** A switch: label and control on one line. */
  toggle?: boolean
  children: ReactNode
}) {
  const errId = useId()
  const name = (
    <>
      {label}
      {required && <b aria-hidden>*</b>}
    </>
  )
  return (
    <div className={`bmc__field${toggle ? ' is-toggle' : ''}`}>
      <div className="bmc__label">
        {htmlFor ? <label htmlFor={htmlFor}>{name}</label> : <span className="bdt__label">{name}</span>}
        {tip && <TipDot label={`About ${label}`} text={tip} />}
      </div>
      <div className="bmc__control" aria-describedby={error ? errId : undefined}>
        {children}
      </div>
      {error && (
        <p id={errId} className="bmc__error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

/** A text input in a FormRow, the commonest field. */
export function TextRow({
  label,
  value,
  onChange,
  placeholder,
  required,
  tip,
  error,
  type = 'text',
  readOnly,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  required?: boolean
  tip?: string
  error?: string | null
  type?: 'text' | 'password' | 'email' | 'number'
  readOnly?: boolean
}) {
  const id = useId()
  return (
    <FormRow label={label} htmlFor={id} required={required} tip={tip} error={error}>
      <input
        id={id}
        type={type}
        value={value}
        readOnly={readOnly}
        placeholder={placeholder}
        aria-invalid={error ? true : undefined}
        aria-required={required || undefined}
        onChange={(e) => onChange(e.target.value)}
      />
    </FormRow>
  )
}
