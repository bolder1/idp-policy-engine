import { useContext, useState, type MouseEvent, type ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ArrowRight, ChevronRight, Globe, MonitorSmartphone, PanelRight, UserRound, Users, Webhook } from 'lucide-react'

import { DENY_ALERT_EVENTS, conditionName, conditionType, denyKey, isDenied, type Condition, type Rule, type Zone } from '../../data'
import { shows } from '../../rollout'
import { attrOf, isRuleValue, modeLabel, reachLabel, valueLabel, versionOp, type Attribute, type AttrConfigValue } from '../../fingerprint'
import { checkName } from '../device-profile-choices'
import { riskOf, riskWords } from '../../risk-level'
import { normaliseWho } from '../../rule-who'
import { daysWords, hoursWords, scheduleGroups, zoneWords } from '../../schedule'
import { useBrand } from '../../store'
import { Badge, Button, Note } from '../../kit'
import { setPeek } from './card-peek-store'
import { PeekInspectCtx } from './peek-inspect'
import { FirstRows, FirstSetting } from '../checked-first-mark'
import { profileKindLabel, profileKindOf } from '../../condition-trim'
import { equalsKind, opWord } from '../library-equals'
import { checkedFirst, type FirstCheck } from '../../checked-first'
import { zoneShape } from '../ConditionPopover'
import { DECISION_NAME, journeyOf } from './model'
import { RISK_LADDER, activeLadder, bandRange, stepWords } from '../../risk-ladder'
import { rememberLabel } from '../../remember'
import { BrandMark } from '../../logos/BrandMark'
import { CHECK_BRAND } from '../../logos/check-brands'
import { profileModeIcon } from './tones'
import { CheckMark } from '../device-profile-parts'
import { HEALTH_OSES } from '../../device-health-v2'
import type { FingerprintProfile } from '../../fingerprint'

/* -----------------------------------------------------------------------------
   What a card peek says (card-peek.tsx, rollout `cardPeeks`): the thing behind a chip, at a glance and no more. A
   heading naming what it is, then the facts as short rows. Read only; the rule's panel is where anything changes.
   -------------------------------------------------------------------------- */

/* The Trusted device card, short (rollout `trustedPeekNote`). */
const TRUSTED_NOTE: boolean = shows('trustedPeekNote')
/** Design only (rollout `profilePeekAccordion`): device health and trusted device peeks read as the zone peek does. */
const PROFILE_ACCORDION: boolean = shows('profilePeekAccordion')

/** The step-up's cases as short sentences: "…: a new device is asked for MFA, and a high risk device is denied." →
 *  "A new device is asked for MFA. A high risk device is denied." */
const sentences = (brief: string): string[] =>
  (brief.includes(': ') ? brief.slice(brief.indexOf(': ') + 2) : brief)
    .replace(/\.$/, '')
    .split(/, and |, (?=a )/)
    .map((x) => `${x.charAt(0).toUpperCase()}${x.slice(1)}.`)

/** How many entries a list shows before it says how many more. */
const LIST = 5

function Head({ kicker, title }: { kicker: string; title: string }) {
  return (
    <div className="bpeek__head">
      <span className="bpeek__kicker">{kicker}</span>
      <h3 className="bpeek__title">{title}</h3>
    </div>
  )
}

/** A row: a mark, a name, a quiet line after it. */
function Row({ icon, name, meta }: { icon?: ReactNode; name: string; meta?: string }) {
  return (
    <li className="bpeek__row">
      {icon && <span className="bpeek__ico">{icon}</span>}
      <span className="bpeek__name">{name}</span>
      {meta && <span className="bpeek__meta">{meta}</span>}
    </li>
  )
}

/** A short list, with how many more when it is long. */
function Rows({ children, more }: { children: ReactNode; more: number }) {
  return (
    <ul className="bpeek__rows">
      {children}
      {more > 0 && <li className="bpeek__more">{more} more</li>}
    </ul>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="bpeek__sec">
      <h4 className="bpeek__sectitle">{title}</h4>
      {children}
    </section>
  )
}

/* --- Who ---------------------------------------------------------------------------------------------------------- */

export function WhoPeek({ rule }: { rule: Rule }) {
  const { groups, users } = useBrand()
  const who = normaliseWho(rule.who)
  const g = (id: string) => groups.find((x) => x.id === id)
  const u = (id: string) => users.find((x) => x.id === id)
  const groupIds = who?.groupIds ?? []
  const userIds = who?.userIds ?? []
  const except = [...(who?.exceptGroupIds ?? []).map((id) => g(id)?.name ?? id), ...(who?.exceptUserIds ?? []).map((id) => u(id)?.name ?? id)]
  if (groupIds.length === 0 && userIds.length === 0)
    return (
      <>
        <Head kicker="Who" title="Default" />
        <p className="bpeek__line">Everyone this policy covers{except.length ? `, except ${except.join(', ')}` : ''}.</p>
      </>
    )
  return (
    <>
      <Head kicker="Who" title={rule.name.trim() || 'This rule'} />
      {groupIds.length > 0 && (
        <Section title="Groups">
          <Rows more={groupIds.length - LIST}>
            {groupIds.slice(0, LIST).map((id) => (
              <Row key={id} icon={<Users size={13} strokeWidth={2} />} name={g(id)?.name ?? 'Deleted group'} meta={g(id) ? `${g(id)!.memberCount.toLocaleString()} people` : undefined} />
            ))}
          </Rows>
        </Section>
      )}
      {userIds.length > 0 && (
        <Section title="People">
          <Rows more={userIds.length - LIST}>
            {userIds.slice(0, LIST).map((id) => (
              <Row key={id} icon={<UserRound size={13} strokeWidth={2} />} name={u(id)?.name ?? 'Not in the directory'} meta={u(id)?.email} />
            ))}
          </Rows>
        </Section>
      )}
      {except.length > 0 && (
        <Section title="Except">
          <p className="bpeek__line">{except.join(', ')}</p>
        </Section>
      )}
    </>
  )
}

/* A device profile's checks WITH their values (rollout `profileValues`). Owner, 8 Dec 2026: "when i hover I can see
   the list of compliance checks and all but not their values so can add windows greater then 10." Each row is named
   as the profile page names it (`checkName`: a floor stored as "at least" is named by its platform) and carries what
   the profile stores, as the page's row reads it: "≥" and the release's own label for a version, the answer for a
   choice. Eight rows before "N more", since a health profile rarely holds more and each row is now worth reading. */
const PROFILE_VALUES: boolean = shows('profileValues')
/* Design only (`peekCheckLogos`): a check's own logo, else its profile kind's mark, in place of one generic device glyph. */
const PEEK_CHECK_LOGOS: boolean = shows('peekCheckLogos')
const CHECK_LIST = 8

function checkValue(a: Attribute, v: AttrConfigValue | undefined): string {
  const c = a.config
  if (c?.kind !== 'version') return valueLabel(a, v)
  const r = isRuleValue(v) ? v : c.value
  return `${versionOp(r.op).symbol} ${c.versions?.find((o) => o.value === r.value)?.label ?? r.value}`
}

/* --- If: one condition ---------------------------------------------------------------------------------------------- */

/* A zone in the peek (rollout `zoneBlacklist`).

   Owner, 1 Dec 2026: "when I hover on any zones … I can see the allow list and deny list over there as well", then of
   the first shape, two sections of rows per zone: "it feels very long and lengthy and very hard to read … maybe allow
   and deny lists for all the sections. If a deny list is not available, please show how we can manage that. Maybe an
   accordion, one thing at a time."

   So: one line per zone, and ONE open at a time. It opens on the first zone that has a blacklist, since that is the
   one with something to say; a zone with one is marked on its line, so the others need not be opened to find out.
   Inside, the two lists are runs of pills rather than a row per entry, which is what made three zones a scroll. An
   empty deny list says so, and where to set one. A condition naming one zone has no accordion: just its two lists. */
const ZONE_LISTS: boolean = shows('zoneBlacklist')
const PILLS = 6

interface ZoneEntry {
  text: string
  deny: boolean
}

function zoneEntries(z: Zone): ZoneEntry[] {
  const l = z.location
  return [
    ...[...z.ip, ...z.asn].map((e) => ({ text: e, deny: isDenied(z, denyKey.net(e)) })),
    ...l.countries.map((p) => ({ text: p, deny: isDenied(z, denyKey.place('country', p)) })),
    ...l.states.map((p) => ({ text: p, deny: isDenied(z, denyKey.place('state', p)) })),
    ...[...l.cities, ...l.ranges.map((r) => r.label)].map((p) => ({ text: p, deny: isDenied(z, denyKey.place('city', p)) })),
  ]
}

/** One list: its name, its entries as pills, and how many more when it is long. */
function ZoneList({ title, entries, deny }: { title: string; entries: ZoneEntry[]; deny: boolean }) {
  return (
    <div className="bpz__list">
      <span className="bpz__label">{title}</span>
      {entries.length > 0 ? (
        <span className="bpz__pills">
          {entries.slice(0, PILLS).map((e) => (
            <Badge key={e.text} tone={deny ? 'negative' : 'neutral'}>
              {e.text}
            </Badge>
          ))}
          {entries.length > PILLS && <span className="bpz__rest">{entries.length - PILLS} more</span>}
        </span>
      ) : (
        <span className="bpz__none">{deny ? 'No entries. Set one to Deny (Blacklist) in Zones to refuse it.' : 'No entries.'}</span>
      )}
      {deny && entries.length > 0 && <span className="bpz__none">Denied before any rule runs.</span>}
    </div>
  )
}

/** A zone's two lists. */
function ZoneBody({ z }: { z: Zone }) {
  const entries = zoneEntries(z)
  return (
    <div className="bpz__body">
      <ZoneList title="Allow (Whitelist)" entries={entries.filter((e) => !e.deny)} deny={false} />
      <ZoneList title="Deny (Blacklist)" entries={entries.filter((e) => e.deny)} deny />
    </div>
  )
}

/** The zones a condition names: one open at a time. */
function ZoneAccordion({ zones }: { zones: Zone[] }) {
  const reduce = useReducedMotion() === true
  const [open, setOpen] = useState<string | null>(() => (zones.find((z) => z.deny?.length) ?? zones[0])?.id ?? null)
  if (zones.length === 0) return null
  if (zones.length === 1) return <ZoneBody z={zones[0]} />
  return (
    /* The press is the peek's own: the peek sits inside the card, whose click opens the rule's panel. */
    <div className="bpz" onClick={(e) => e.stopPropagation()}>
      {zones.map((z) => {
        const on = open === z.id
        return (
          <section key={z.id} className={`bpz__item${on ? ' is-open' : ''}`}>
            <button type="button" className="bpz__head" aria-expanded={on} onClick={() => setOpen(on ? null : z.id)}>
              <ChevronRight className="bpz__chev" size={14} strokeWidth={2} aria-hidden />
              <span className="bpz__name">{z.name}</span>
              {!!z.deny?.length && <Badge tone="negative">Blacklist</Badge>}
            </button>
            <AnimatePresence initial={false}>
              {on && (
                <motion.div
                  key="body"
                  className="bpz__fold"
                  initial={reduce ? false : { height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
                  transition={{ duration: reduce ? 0 : 0.2, ease: 'easeOut' }}
                >
                  <ZoneBody z={z} />
                </motion.div>
              )}
            </AnimatePresence>
          </section>
        )
      })}
    </div>
  )
}

/* A profile's mark: its platform's logo for a one-platform health profile, else its kind's glyph. */
function ProfileMark({ p }: { p: FingerprintProfile }) {
  const brand = p.os ? CHECK_BRAND[`os-${p.os}`] : undefined
  const Kind = profileModeIcon(p.mode, MonitorSmartphone)
  return brand ? <BrandMark brand={brand} size={14} /> : <Kind size={14} strokeWidth={2} aria-hidden />
}

/** A profile's checks, each with its own icon and the value it holds. */
export function ProfileBody({ p, level }: { p: FingerprintProfile; level?: ReturnType<typeof riskOf> }) {
  const valued = p.enabled.map((a) => attrOf(p.mode, a)).filter((a): a is Attribute => !!a)
  const os = p.os && HEALTH_OSES.find((o) => o.id === p.os)?.label
  return (
    <div className="bpz__body">
      <span className="bpz__label">
        {[os, p.mode === 'device' ? reachLabel(p.reach) : null].filter(Boolean).join(' · ') || modeLabel(p)}
      </span>
      <ul className="bpeek__rows">
        {valued.slice(0, CHECK_LIST).map((a) => (
          <li key={a.id} className="bpeek__row is-valued">
            <CheckMark attr={a} keep />
            <span className="bpeek__name">{checkName(a, p.config)}</span>
            {a.config && <span className="bpeek__meta">{checkValue(a, p.config[a.id])}</span>}
          </li>
        ))}
        {valued.length > CHECK_LIST && <li className="bpeek__more">{valued.length - CHECK_LIST} more</li>}
      </ul>
      {level && <p className={`bpeek__risk is-${level}`}>{riskWords(level)}</p>}
    </div>
  )
}

/* The device profiles a condition names, as the zone peek reads its zones (owner, 9 Dec 2026: "just like while hover we
   can see the whole zones beautifully, create the same for device health and trusted device"): one open at a time,
   each head the profile's platform logo and name, its body the checks with their values. */
function ProfileAccordion({ c, profiles }: { c: Condition; profiles: FingerprintProfile[] }) {
  const reduce = useReducedMotion() === true
  const [open, setOpen] = useState<string | null>(() => profiles[0]?.id ?? null)
  if (profiles.length === 0) return null
  if (profiles.length === 1) return <ProfileBody p={profiles[0]} level={riskOf(c, profiles[0].id)} />
  return (
    <div className="bpz" onClick={(e) => e.stopPropagation()}>
      {profiles.map((p) => {
        const on = open === p.id
        return (
          <section key={p.id} className={`bpz__item${on ? ' is-open' : ''}`}>
            <button type="button" className="bpz__head" aria-expanded={on} onClick={() => setOpen(on ? null : p.id)}>
              <ChevronRight className="bpz__chev" size={14} strokeWidth={2} aria-hidden />
              <span className="bpz__mark" aria-hidden>
                <ProfileMark p={p} />
              </span>
              <span className="bpz__name">{p.name}</span>
            </button>
            <AnimatePresence initial={false}>
              {on && (
                <motion.div
                  key="body"
                  className="bpz__fold"
                  initial={reduce ? false : { height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
                  transition={{ duration: reduce ? 0 : 0.2, ease: 'easeOut' }}
                >
                  <ProfileBody p={p} level={riskOf(c, p.id)} />
                </motion.div>
              )}
            </AnimatePresence>
          </section>
        )
      })}
    </div>
  )
}

/** What the zone or profile itself checks before the rule (checked-first.ts), as the peek's last section. */
function FirstSection({ check }: { check: FirstCheck | null }) {
  if (!check) return null
  return (
    <Section title="Checked first">
      {check.setting ? (
        <FirstSetting setting={check.setting} />
      ) : (
        <>
          <p className="bpeek__line">{check.lead}</p>
          {check.rows.length > 0 && <FirstRows check={check} />}
        </>
      )}
      {check.none && <p className="bpeek__line">{check.none}</p>}
    </Section>
  )
}

/** The zone peek's Details (peek-inspect.ts): one press per zone the condition names, into the page's inspector. */
function ZoneDetails({ zones, open }: { zones: Zone[]; open: (zoneId: string) => void }) {
  if (zones.length === 0) return null
  const press = (id: string) => {
    setPeek(null)
    open(id)
  }
  /* The press is the peek's, not the card's under it: React carries a click up through the popover's portal, and the
     card's own press would fold it. */
  const hold = (e: MouseEvent) => e.stopPropagation()
  return (
    <div className="bpeek__sec" onClick={hold}>
      {zones.map((z) => (
        <div key={z.id}>
          <Button variant="ghost" size="sm" icon={PanelRight} onClick={() => press(z.id)}>
            {zones.length === 1 ? 'Details' : `${z.name} details`}
          </Button>
        </div>
      ))}
    </div>
  )
}

export function CondPeek({ c, post = false }: { c: Condition; post?: boolean }) {
  const { zones, fingerprints, groups, users, hooks } = useBrand()
  const inspect = useContext(PeekInspectCtx)
  const t = conditionType(c.typeId)
  /* Named by its kind, and compared with "=", as the card and the panel say it (condition-trim.ts, library-equals.ts). */
  const name = profileKindLabel(profileKindOf(c, (id) => fingerprints.find((p) => p.id === id)?.mode)) ?? conditionName(c, post)
  const vals = c.values.filter(Boolean)
  const op = equalsKind(c.typeId) ? opWord(c.typeId, c.operator) : t.valueKind === 'fingerprint' && c.operator === 'matches' ? 'is' : c.operator

  if (t.valueKind === 'zone')
    return (
      <>
        <Head kicker={`${name} ${op}`} title={vals.length === 1 ? (zones.find((z) => z.id === vals[0])?.name ?? 'Deleted zone') : `${vals.length} zones`} />
        {ZONE_LISTS && <ZoneAccordion key={vals.join('|')} zones={vals.map((id) => zones.find((x) => x.id === id)).filter((z): z is Zone => !!z)} />}
        {vals.map((id) => {
          const z = zones.find((x) => x.id === id)
          if (!z) return <p key={id} className="bpeek__line">A zone that no longer exists.</p>
          if (ZONE_LISTS) return null
          const places = [...z.location.countries, ...z.location.states, ...z.location.cities]
          return (
            <Section key={id} title={vals.length > 1 ? z.name : zoneShape(z)}>
              <Rows more={z.ip.length + places.length - LIST}>
                {[...z.ip.map((ip) => ({ k: `ip:${ip}`, text: ip, meta: 'IP' })), ...places.map((p) => ({ k: `pl:${p}`, text: p, meta: 'Location' }))]
                  .slice(0, LIST)
                  .map((e) => (
                    <Row key={e.k} icon={<Globe size={13} strokeWidth={2} />} name={e.text} meta={e.meta} />
                  ))}
              </Rows>
            </Section>
          )
        })}
        {inspect && <ZoneDetails zones={vals.map((id) => zones.find((x) => x.id === id)).filter((z): z is Zone => !!z)} open={inspect} />}
      </>
    )

  if (t.valueKind === 'fingerprint' && PROFILE_ACCORDION) {
    const ps = vals.map((id) => fingerprints.find((x) => x.id === id)).filter((p): p is FingerprintProfile => !!p)
    const check = checkedFirst(c, { zones, fingerprints })
    return (
      <>
        <Head kicker={`${name} ${op}`} title={vals.length === 1 ? (ps[0]?.name ?? 'Deleted profile') : `${vals.length} device profiles`} />
        <ProfileAccordion key={vals.join('|')} c={c} profiles={ps} />
        {check && !check.quiet && (
          <Note title="Before this rule" as="h4" className="bpeek__note">
            {sentences(check.brief).map((x) => (
              <span key={x} className="bpeek__noteline">{x}</span>
            ))}
          </Note>
        )}
      </>
    )
  }

  if (t.valueKind === 'fingerprint' && TRUSTED_NOTE) {
    /* One heading, one quiet line, one Note: what the profile is, then what happens before this rule. The checks
       themselves are the profile's page, not the hover (owner, 7 Dec 2026). */
    const ps = vals.map((id) => fingerprints.find((x) => x.id === id))
    const one = ps.length === 1 ? ps[0] : undefined
    const check = checkedFirst(c, { zones, fingerprints })
    const level = one ? riskOf(c, vals[0]) : undefined
    return (
      <>
        <Head kicker={`${name} ${op}`} title={vals.length === 1 ? (one?.name ?? 'Deleted profile') : `${vals.length} device profiles`} />
        {one && (
          <p className="bpeek__line">
            {reachLabel(one.reach)} · {one.enabled.length} {one.enabled.length === 1 ? 'check' : 'checks'}
            {level && ` · ${riskWords(level)}`}
          </p>
        )}
        {vals.length > 1 && <p className="bpeek__line">{ps.map((p) => p?.name ?? 'Deleted profile').join(', ')}</p>}
        {check && !check.quiet && (
          <Note title="Before this rule" as="h4" className="bpeek__note">
            {sentences(check.brief).map((x) => (
              <span key={x} className="bpeek__noteline">{x}</span>
            ))}
          </Note>
        )}
      </>
    )
  }

  if (t.valueKind === 'fingerprint')
    return (
      <>
        <Head kicker={`${name} ${op}`} title={vals.length === 1 ? (fingerprints.find((p) => p.id === vals[0])?.name ?? 'Deleted profile') : `${vals.length} device profiles`} />
        {vals.map((id) => {
          const p = fingerprints.find((x) => x.id === id)
          if (!p) return <p key={id} className="bpeek__line">A device profile that no longer exists.</p>
          const checks = p.enabled.map((a) => attrOf(p.mode, a)?.name).filter((l): l is string => !!l)
          const valued = p.enabled.map((a) => attrOf(p.mode, a)).filter((a): a is Attribute => !!a)
          /* This profile's own risk level (rollout `profileRisk`, per profile). */
          const level = riskOf(c, id)
          return (
            <Section key={id} title={vals.length > 1 ? p.name : `${modeLabel(p)} · ${reachLabel(p.reach)}`}>
              {PROFILE_VALUES ? (
                <ul className="bpeek__rows">
                  {valued.slice(0, CHECK_LIST).map((a) => {
                    const brand = PEEK_CHECK_LOGOS ? CHECK_BRAND[a.id] : undefined
                    const KindMark = PEEK_CHECK_LOGOS ? profileModeIcon(p.mode, MonitorSmartphone) : MonitorSmartphone
                    return (
                    <li key={a.id} className="bpeek__row is-valued">
                      <span className={`bpeek__ico${brand ? ' is-brand' : ''}`}>
                        {brand ? <BrandMark brand={brand} size={13} /> : <KindMark size={13} strokeWidth={2} />}
                      </span>
                      <span className="bpeek__name">{checkName(a, p.config)}</span>
                      {a.config && <span className="bpeek__meta">{checkValue(a, p.config[a.id])}</span>}
                    </li>
                    )
                  })}
                  {valued.length > CHECK_LIST && <li className="bpeek__more">{valued.length - CHECK_LIST} more</li>}
                </ul>
              ) : (
                <Rows more={checks.length - LIST}>
                  {checks.slice(0, LIST).map((l) => (
                    <Row key={l} icon={<MonitorSmartphone size={13} strokeWidth={2} />} name={l} />
                  ))}
                </Rows>
              )}
              {level && <p className={`bpeek__risk is-${level}`}>{riskWords(level)}</p>}
            </Section>
          )
        })}
        <FirstSection check={checkedFirst(c, { zones, fingerprints })} />
      </>
    )

  if (t.valueKind === 'schedule')
    return (
      <>
        <Head kicker={name} title={zoneWords(c.tz)} />
        <Rows more={0}>
          {scheduleGroups(vals).map((g) => (
            <Row key={`${daysWords(g.days)}${hoursWords(g.hours)}`} name={daysWords(g.days)} meta={hoursWords(g.hours)} />
          ))}
        </Rows>
      </>
    )

  if (t.valueKind === 'group' || t.valueKind === 'user')
    return (
      <>
        <Head kicker={`${name} ${op}`} title={`${vals.length} ${t.valueKind === 'group' ? (vals.length === 1 ? 'group' : 'groups') : vals.length === 1 ? 'person' : 'people'}`} />
        <Rows more={vals.length - LIST}>
          {vals.slice(0, LIST).map((id) => {
            const gr = t.valueKind === 'group' ? groups.find((x) => x.id === id) : undefined
            const us = t.valueKind === 'user' ? users.find((x) => x.id === id) : undefined
            return (
              <Row
                key={id}
                icon={t.valueKind === 'group' ? <Users size={13} strokeWidth={2} /> : <UserRound size={13} strokeWidth={2} />}
                name={gr?.name ?? us?.name ?? id}
                meta={gr ? `${gr.memberCount.toLocaleString()} people` : us?.email}
              />
            )
          })}
        </Rows>
      </>
    )

  if (t.valueKind === 'hook')
    return (
      <>
        <Head kicker={`${name} ${op}`} title={hooks.find((h) => h.id === vals[0])?.name ?? 'Deleted hook'} />
        <Rows more={0}>
          {vals.map((id) => {
            const h = hooks.find((x) => x.id === id)
            return <Row key={id} icon={<Webhook size={13} strokeWidth={2} />} name={h?.name ?? 'Deleted hook'} meta={h ? `Answers within ${h.timeoutMs}ms` : undefined} />
          })}
        </Rows>
      </>
    )

  /* Everything else is its own words: the attribute, how it compares, the values. */
  return (
    <>
      <Head kicker={name} title={op} />
      <Rows more={vals.length - LIST}>
        {vals.slice(0, LIST).map((v) => (
          <Row key={v} name={`${v}${t.unit ? ` ${t.unit}` : ''}`} />
        ))}
      </Rows>
    </>
  )
}

/* --- Then ------------------------------------------------------------------------------------------------------------ */

export function ThenPeek({ rule }: { rule: Rule }) {
  const deny = rule.decision === 'deny'
  /* A Deny that signs the person in first (rollout `denyFactors`): its factors, then the refusal. */
  const steps = deny && rule.denyAfter ? [...journeyOf({ ...rule, decision: rule.denyAfter }).slice(0, -1), ...journeyOf(rule)] : journeyOf(rule)
  const alerts = (rule.denyAlertOn ?? []).map((e) => DENY_ALERT_EVENTS.find((x) => x.id === e)?.label ?? e)
  return (
    <>
      <Head kicker="Then" title={DECISION_NAME[rule.decision]} />
      <ol className="bpeek__steps">
        {steps.map((s, i) => (
          <li key={`${s.id}-${i}`} className={`bpeek__step is-${s.kind ?? 'step'}`}>
            {i > 0 && <ArrowRight size={11} strokeWidth={2} aria-hidden className="bpeek__arrow" />}
            <span>
              {s.label}
              {s.sub && <em>{s.sub}</em>}
            </span>
          </li>
        ))}
      </ol>
      {!deny && rule.rememberMfa && <p className="bpeek__line">Remembers the second factor for {rememberLabel(rule)}.</p>}
      {/* By device risk (rollout `riskLadder`): each band and its step. */}
      {RISK_LADDER && activeLadder(rule) && (
        <Section title="By device risk">
          {(['low', 'middle', 'high'] as const).map((b) => (
            <p key={b} className="bpeek__line">
              {bandRange(activeLadder(rule)!, b)} · {stepWords(activeLadder(rule)!, b)}
            </p>
          ))}
        </Section>
      )}
      {deny && rule.denyMessage && (
        <Section title="Message">
          <p className="bpeek__quote">{rule.denyMessage}</p>
        </Section>
      )}
      {deny && (rule.denyAction || rule.denyContact) && (
        <Section title="Next step">
          <p className="bpeek__line">{[rule.denyAction, rule.denyContact].filter(Boolean).join(' · ')}</p>
        </Section>
      )}
      {deny && alerts.length > 0 && (
        <Section title="Email alerts">
          <p className="bpeek__line">{alerts.join(', ')}</p>
        </Section>
      )}
    </>
  )
}
