import { useState, type ReactNode } from 'react'
import { type LucideIcon } from 'lucide-react'

import { Badge, TipMark, Toggle } from '../../kit'
import { Picker } from '../../picker'
import { MFA_LOOKS, setMfaLook, useLooksShown, useMfaLook, type MfaLook } from './panel-looks'
import './panel-looks.css'

/* Remember MFA Verification / Force MFA, one or neither (panel-looks.ts; owner, 2 Dec 2026). "Settings rows" is the
   owner's pick from the first round ("only the … settings row"); the other five are the second round ("five more …
   for both"). Every look has the same two items, the console's names and sentences word for word, and the chosen
   one's setting. None uses a radio: the two yes/no rows under it are ticks, and the owner refused both kinds of mark
   in one panel. */

export type MfaPick = 'none' | 'remember' | 'force'
export type MfaItem = { value: Exclude<MfaPick, 'none'>; label: string; tip: string; icon: LucideIcon
  /** One line under the name; the console's full sentence (`tip`) moves to the ⓘ beside the name (owner, 3 Dec 2026). */
  short?: string
  /** The console's sentence as the line, always: no mark, no "Not with …" (mfaNested, owner 3 Dec: "all copy as it is"). */
  plain?: boolean }

type Look = {
  items: MfaItem[]
  pick: MfaPick
  choose: (v: MfaPick) => void
  setting: (v: MfaItem['value']) => ReactNode
  /** The chosen one's setting in words, for the looks that say it on one line. */
  summary: (v: MfaItem['value']) => string
}

export function MfaChoice(props: Look) {
  const look = useMfaLook()
  const shown = useLooksShown()
  return (
    <div className={`plk plk-mfa is-${look}`}>
      {shown && <LookPick label="Second factor look" value={look} options={MFA_LOOKS} onChange={(v) => setMfaLook(v as MfaLook)} />}
      {look === 'rows' && <Rows {...props} />}
      {look === 'summary' && <Summary {...props} />}
      {look === 'scale' && <Scale {...props} />}
      {look === 'columns' && <Columns {...props} />}
      {look === 'use' && <UseRows {...props} />}
      {look === 'tabs' && <Tabs {...props} />}
    </div>
  )
}

const GROUP = 'Remember MFA Verification or Force MFA'

/* Picked. Hairline settings rows, a mark at the row's end and a slate rule on the chosen row, its setting under it. */
/* Two switches, not radios or ticks (owner, 3 Dec 2026: radios want a parent question; ticks would read like the
   independent ticks under them). Each is a setting of its own, as the live console has it; turning one on turns the
   other off, and while one is on the other's line says which it can't run with. */
function Rows({ items, pick, choose, setting }: Look) {
  return (
    <div className="plk-rows is-switches" role="group" aria-label={GROUP}>
      {items.map((c) => {
        const on = pick === c.value
        const other = pick !== 'none' && !on ? items.find((i) => i.value === pick) : undefined
        return (
          <div key={c.value} className={`plk-row${on ? ' is-on' : ''}`}>
            <div className={`plk-row__head is-static${on ? ' is-on' : ''}`}>
              <span className="plk-ico" aria-hidden>
                <c.icon size={15} />
              </span>
              <span className="plk-text">
                <b className="plk-name">
                  {c.label}
                  {c.short && <TipMark text={c.tip} />}
                </b>
                <span className="plk-desc">{other && !c.plain ? `Not with ${other.label}` : (c.short ?? c.tip)}</span>
                {c.short && <span className="u-sr-only">{c.tip}</span>}
              </span>
              <span className="plk-row__switch">
                <Toggle size="sm" label={c.label} checked={on} onChange={(v) => choose(v ? c.value : 'none')} />
              </span>
            </div>
            {on && <div className="plk-row__body">{setting(c.value)}</div>}
          </div>
        )
      })}
    </div>
  )
}

/* 1. One calm line saying what is on; Edit opens the choice and its setting under it. */
function Summary(props: Look) {
  return (
    /* Always open, no Edit or Done (owner, 3 Dec 2026: "they don't want this done and edit option"). */
    <div className="plk-sum is-open">
      <Rows {...props} />
    </div>
  )
}

/* 2. A track from "less often" to "more often": Remember, Off, Force, in the order they ask. */
function Scale({ items, pick, choose, setting }: Look) {
  const remember = items.find((i) => i.value === 'remember')
  const force = items.find((i) => i.value === 'force')
  const stops: { value: MfaPick; label: string; icon?: LucideIcon }[] = [
    { value: 'remember', label: remember?.label ?? '', icon: remember?.icon },
    { value: 'none', label: 'Off' },
    { value: 'force', label: force?.label ?? '', icon: force?.icon },
  ]
  const chosen = items.find((i) => i.value === pick)
  return (
    <div className="plk-scale">
      <div className="plk-scale__ends" aria-hidden>
        <span>Less often</span>
        <span>More often</span>
      </div>
      <div className="plk-scale__track" role="radiogroup" aria-label={GROUP}>
        {stops.map((s) => {
          const on = pick === s.value
          return (
            <button key={s.value} type="button" role="radio" aria-checked={on} className={`plk-scale__stop${on ? ' is-on' : ''}`} onClick={() => choose(s.value)}>
              {s.icon && <s.icon size={14} aria-hidden />}
              {s.label}
            </button>
          )
        })}
      </div>
      {chosen && (
        <div className="plk-scale__more">
          <span className="plk-desc">{chosen.tip}</span>
          {setting(chosen.value)}
        </div>
      )}
    </div>
  )
}

/* 3. Side by side, as a plan comparison: each column its sentence, its setting and Use this; the chosen one In use. */
function Columns({ items, pick, choose, setting }: Look) {
  return (
    <div className="plk-cols" role="group" aria-label={GROUP}>
      {items.map((c) => {
        const on = pick === c.value
        return (
          <div key={c.value} className={`plk-col${on ? ' is-on' : ''}`}>
            <div className="plk-col__head">
              <span className="plk-ico" aria-hidden>
                <c.icon size={15} />
              </span>
              <b className="plk-name">{c.label}</b>
            </div>
            <span className="plk-desc">{c.tip}</span>
            <div className="plk-col__setting">{on && setting(c.value)}</div>
            <div className="plk-col__foot">
              {on ? (
                <>
                  <Badge tone="positive">In use</Badge>
                  <button type="button" className="plk-link" onClick={() => choose('none')}>
                    Turn off
                  </button>
                </>
              ) : (
                <button type="button" className="plk-use" onClick={() => choose(c.value)}>
                  Use this
                </button>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

/* 4. Rows with a Use button at the end: the button says the choice moves; the chosen row says In use. */
function UseRows({ items, pick, choose, setting }: Look) {
  return (
    <div className="plk-rows is-use" role="group" aria-label={GROUP}>
      {items.map((c) => {
        const on = pick === c.value
        return (
          <div key={c.value} className={`plk-row${on ? ' is-on' : ''}`}>
            <div className="plk-row__head is-static">
              <span className="plk-ico" aria-hidden>
                <c.icon size={15} />
              </span>
              <span className="plk-text">
                <b className="plk-name">{c.label}</b>
                <span className="plk-desc">{c.tip}</span>
              </span>
              {on ? (
                <span className="plk-row__end">
                  <Badge tone="positive">In use</Badge>
                  <button type="button" className="plk-link" onClick={() => choose('none')}>
                    Turn off
                  </button>
                </span>
              ) : (
                <button type="button" className="plk-use" onClick={() => choose(c.value)}>
                  Use
                </button>
              )}
            </div>
            {on && <div className="plk-row__body">{setting(c.value)}</div>}
          </div>
        )
      })}
    </div>
  )
}

/* 5. Tabs: read either freely, switch it on from inside its tab. The tab in use says so. */
function Tabs({ items, pick, choose, setting }: Look) {
  const [tab, setTab] = useState<MfaItem['value']>(pick === 'none' ? items[0].value : pick)
  const c = items.find((i) => i.value === tab) ?? items[0]
  const on = pick === c.value
  return (
    <div className="plk-tabs">
      <div className="plk-tabs__bar" role="tablist" aria-label={GROUP}>
        {items.map((i) => (
          <button key={i.value} type="button" role="tab" aria-selected={tab === i.value} className={`plk-tabs__tab${tab === i.value ? ' is-shown' : ''}`} onClick={() => setTab(i.value)}>
            <i.icon size={14} aria-hidden />
            {i.label}
            {pick === i.value && <Badge tone="positive">In use</Badge>}
          </button>
        ))}
      </div>
      <div className="plk-tabs__panel" role="tabpanel">
        <span className="plk-desc">{c.tip}</span>
        {on && setting(c.value)}
        <div className="plk-tabs__foot">
          {on ? (
            <button type="button" className="plk-link" onClick={() => choose('none')}>
              Turn off
            </button>
          ) : (
            <button type="button" className="plk-use" onClick={() => choose(c.value)}>
              Use {c.label}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

/** The Look dropdown at the top of a panel (panel-looks.ts). */
export function LookPick({ label, value, options, onChange }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void }) {
  return (
    <div className="plk-pick">
      <Picker size="sm" prefix="Look" label={label} value={value} options={options} onChange={onChange} />
    </div>
  )
}
