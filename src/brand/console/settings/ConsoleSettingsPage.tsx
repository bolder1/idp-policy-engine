import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Download } from 'lucide-react'

import { Button, SaveBar } from '../../kit'
import { PageHead } from '../../Shell'
import { useBrand } from '../../store'
import { LeaveGuardHost, useLeaveGuard, type LeaveGuardOptions } from '../../leave-guard'
import { LicensesBody } from '../../admin/license-page'
import { ManageCardsPage } from '../../admin/account-pages'
import { CustomScopesPage } from '../../admin/automation-pages'
import { FieldView, NotifyTable } from '../../admin/settings-page'
import type { FieldCtx, Section } from '../../admin/settings-data'
import { NOTIFY_EVENTS, tenantSettings, type NotifyRow, type SettingValue, type SettingsValues } from '../../admin/seed3-ops'
import { AdminConsoleForm, SavedLine } from '../../screens/OrganisationPages'
import { useConsoleDraft } from '../../screens/console-draft'
import {
  ADMIN_CONSOLE,
  CUSTOM_SCOPES,
  DELETION,
  DETAILS,
  LANGUAGES,
  LICENSES,
  NOTIFICATIONS,
  REVERIFICATION,
  SAVED_CARDS,
  SECURITY_CONTROLS,
  SIGN_IN,
  blockKey,
  topLevelKey,
} from './placement'
import { firstFocus, focusSetting, isNewVisit } from './arrive'
import { settingsReviewRows } from './review'
import { CONSOLE_SETTINGS_SECTIONS, type ConsoleSettingsSection } from './sections'
import '../../admin/admin-ops.css'
import './settings.css'

/* -----------------------------------------------------------------------------
   Settings in the Proposed console (spec 2026-11-28-console-round2-one-home-design.md, 5.1): only what is the whole
   organisation's. Six sections, one page, one draft and one save for every section, so moving between sections keeps
   what was typed and leaving the page asks (useLeaveGuard).

   The store holds one leave guard. The page's is `PageGuard`. The lists drawn inside it (Custom scopes, Saved cards)
   open sliders with guards of their own: embedded, those guard only while open, and hand the guard back to the page
   when they shut (`LeaveGuardHost`), so the page's draft is never left unguarded. Their add buttons and Make payment are
   secondary there: the save bar holds the one orange button.

   Each field is Today's own (admin/settings-data.ts, admin/settings-page.tsx), drawn once: the two-step and
   password-recovery settings now live in Authentication methods, so they are not drawn here. A setting that moves
   moved to the sign-in pages or the End-user dashboard is not drawn here at all.
   -------------------------------------------------------------------------- */

/** A section of Today's fields: the heading, then each field in a row that search can scroll to. */
function SettingsSection({ section, ctx, onDownload }: { section: Section; ctx: FieldCtx; onDownload: () => void }) {
  const id = useId()
  return (
    <section className="badm-ops__section" aria-labelledby={id}>
      <div className="badm-ops__sectionhead">
        <h2 id={id}>{section.label}</h2>
        {section.download && (
          <Button variant="link" icon={Download} onClick={onDownload}>
            Download
          </Button>
        )}
      </div>
      {section.lead && <p className="badm-ops__none">{section.lead}</p>}
      <div className="bmc__fields">
        {section.fields.map((f, i) =>
          'key' in f ? (
            <div key={f.key} className="cset__setting" data-setting={f.key}>
              <FieldView field={f} ctx={ctx} />
            </div>
          ) : (
            <FieldView key={`${f.kind}-${i}`} field={f} ctx={ctx} />
          ),
        )}
      </div>
    </section>
  )
}

/** A block that is not one of Today's fields (a list, a table, a form), in a row search can scroll to. */
function Block({ id, title, caption, children }: { id: string; title?: string; caption?: string; children: ReactNode }) {
  return (
    <section className="badm-ops__section cset__setting" data-setting={id}>
      {title && (
        <div className="cset__listhead">
          <h2>{title}</h2>
          {caption && <p>{caption}</p>}
        </div>
      )}
      {children}
    </section>
  )
}

const listHead = (title: string, caption?: string) => (
  <div className="cset__listhead">
    <h2>{title}</h2>
    {caption && <p>{caption}</p>}
  </div>
)

/** The page's one leave guard, in a component of its own so a slider that shuts can hand the guard back: a new key mounts
    it again, and mounting registers it. Drawn outside `LeaveGuardHost`, so its own release hands nothing back. */
function PageGuard(opts: LeaveGuardOptions) {
  useLeaveGuard(opts)
  return null
}

export function ConsoleSettingsPage({ section, field }: { section?: ConsoleSettingsSection; field?: string }) {
  const { showToast, screen } = useBrand()
  const saved = tenantSettings.use()
  const [draft, setDraft] = useState<SettingsValues>(saved)
  const consoleDraft = useConsoleDraft()
  const [active, setActive] = useState<ConsoleSettingsSection>(section ?? 'general')
  /* Each new navigation (a search result, even a repeat of one) moves the page to its section; the draft stays. */
  const [seen, setSeen] = useState<object>()
  if (isNewVisit(seen, screen)) {
    setSeen(screen)
    if (section) setActive(section)
  }
  const [revealed, setRevealed] = useState<string[]>([])
  const root = useRef<HTMLDivElement>(null)

  const settingsDirty = JSON.stringify(draft) !== JSON.stringify(saved)
  const dirty = settingsDirty || consoleDraft.dirty

  const set = (key: string, value: SettingValue) => setDraft((d) => ({ ...d, values: { ...d.values, [key]: value } }))
  const setNotify = (event: string, p: Partial<NotifyRow>) =>
    setDraft((d) => {
      const row = d.notify[event]
      return row ? { ...d, notify: { ...d.notify, [event]: { ...row, ...p } } } : d
    })

  /* One save, one toast, whichever sections changed: the Admin console's own toast stays on its own page. */
  const save = (): boolean => {
    if (settingsDirty) tenantSettings.set(draft)
    if (consoleDraft.dirty) consoleDraft.save({ quiet: true })
    showToast('Settings saved.')
    return true
  }
  const discard = () => {
    setDraft(saved)
    consoleDraft.discard()
  }
  /* A slider inside a section shut: mount the page's guard again (PageGuard), so it is the one in place. */
  const [turn, setTurn] = useState(0)
  const handBack = useCallback(() => setTurn((t) => t + 1), [])

  const copy = (label: string, value: string) =>
    void navigator.clipboard?.writeText(value).then(
      () => showToast(`${label} copied.`),
      () => showToast(`${label} could not be copied.`, undefined, { tone: 'warning' }),
    )
  const ctx: FieldCtx = { values: draft.values, set, errors: {}, revealed, setRevealed, copy }
  const download = () => showToast('Customer keys downloaded.')

  /* A search result names a setting: bring its row into view and put focus on its first control, once per navigation
     (coming back to the section later leaves focus alone). A row not drawn now lands on its block. */
  useEffect(() => {
    if (!field) return
    const key = topLevelKey(field)
    const block = blockKey(key)
    return firstFocus(screen, () => focusSetting(root.current, key) || (!!block && focusSetting(root.current, block)))
  }, [field, screen])

  let body: ReactNode
  switch (active) {
    case 'general':
      body = (
        <div className="badm-ops__form cset__wide">
          <SettingsSection section={LANGUAGES} ctx={ctx} onDownload={download} />
          <Block id={ADMIN_CONSOLE}>
            <SavedLine mark={consoleDraft.savedMark} />
            <AdminConsoleForm draft={consoleDraft.draft} setDraft={consoleDraft.setDraft} />
          </Block>
        </div>
      )
      break
    case 'sessions':
      body = (
        <div className="badm-ops__form" data-footer-edge>
          <SettingsSection section={SIGN_IN} ctx={ctx} onDownload={download} />
          <SettingsSection section={SECURITY_CONTROLS} ctx={ctx} onDownload={download} />
        </div>
      )
      break
    case 'lifecycle':
      body = (
        <div className="badm-ops__form" data-footer-edge>
          <SettingsSection section={REVERIFICATION} ctx={ctx} onDownload={download} />
          <SettingsSection section={DELETION} ctx={ctx} onDownload={download} />
        </div>
      )
      break
    case 'notifications':
      body = (
        <div className="badm-ops__form cset__wide" data-footer-edge>
          <Block id={NOTIFICATIONS}>
            <NotifyTable
              events={NOTIFY_EVENTS}
              draft={draft}
              setNotify={setNotify}
              setAll={(email) => NOTIFY_EVENTS.forEach((e) => draft.notify[e]?.on && setNotify(e, { email }))}
            />
          </Block>
        </div>
      )
      break
    case 'developer':
      body = (
        <div className="badm-ops__form cset__wide" data-footer-edge>
          <SettingsSection section={DETAILS} ctx={ctx} onDownload={download} />
          <Block id={CUSTOM_SCOPES}>
            <div className="badm cset__embed">
              <CustomScopesPage embedded head={listHead('Custom scopes', 'These scopes authorize applications to access protected resources.')} />
            </div>
          </Block>
        </div>
      )
      break
    case 'billing':
      body = (
        <div className="badm-ops__form cset__wide" data-footer-edge>
          <Block id={LICENSES} title="Licenses">
            <div className="badm cset__embed">
              <LicensesBody embedded />
            </div>
          </Block>
          <Block id={SAVED_CARDS}>
            <div className="badm cset__embed">
              <ManageCardsPage embedded head={listHead('Saved cards')} />
            </div>
          </Block>
        </div>
      )
      break
  }

  return (
    <div className="bpage badm cset" ref={root}>
      <PageHead title="Settings" />
      <div className="badm-ops__settings">
        <nav aria-label="Settings sections" className="cset__nav">
          <ul className="badm-ops__subnav">
            {CONSOLE_SETTINGS_SECTIONS.map((s) => (
              <li key={s.id}>
                <button type="button" className={s.id === active ? 'is-on' : ''} aria-current={s.id === active ? 'true' : undefined} onClick={() => setActive(s.id)}>
                  {s.label}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <LeaveGuardHost handBack={handBack}>{body}</LeaveGuardHost>
      </div>
      <PageGuard key={turn} dirty={dirty} save={save} saveLabel="Save" />
      <SaveBar open={dirty} review={[...consoleDraft.review, ...settingsReviewRows(saved, draft)]} onSave={save} saveLabel="Save" onDiscard={discard} discardLabel="Cancel" />
    </div>
  )
}
