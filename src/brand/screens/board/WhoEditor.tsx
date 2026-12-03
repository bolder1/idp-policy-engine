import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeft, Check, Eye, Pencil, Plus, UserRound, Users, X } from 'lucide-react'

import { Badge, Button, IconButton, Modal, SearchBox } from '../../kit'
import { Picker } from '../../picker'
import { NoMatches } from '../../empty'
import { Face, FaceStack, type FaceItem } from '../../faces'
import { EVERYONE, type Audience, type Rule, type RuleWho } from '../../data'
import { useBrand, useNameLookup } from '../../store'
import { outsideAudience } from '../../audience-ops'
import { normaliseWho, type WhoKind, type WhoList } from '../../rule-who'
import { shows } from '../../rollout'
/* The reason as a card with a line on what the rule needs (rollout.ts `gapCards`, Design only; owner, 2 Dec 2026). */
const GAP_CARDS: boolean = shows('gapCards')
import { WHO_COUNT, countWord } from '../../who-count'
import { useShows } from './builder-version'
import { useWhoInPanel } from './who-place'
import { gapText, useRuleGaps } from './rule-gaps'

/* -----------------------------------------------------------------------------
   WHO — the people a rule applies to.

   It edits `Rule.who` and nothing else. The If cards are not read and not
   written here, whatever shape they have: who is ANDed with the whole WHEN (see
   `rule-who.ts`), so a rule with two ways in still has exactly one who, and
   this section is always the place it is chosen.

   --- TWO ENTITIES, ONE DIALOG ---------------------------------------------------

   Groups and people are a row each (owner, 18 Sep 2026: "I want two separate
   entities, one for user-specific settings and another for group-specific
   settings; on click open the same popup, but one shows users and one shows
   groups"). Each row says what it holds and opens the same dialog scoped to its
   own kind, so the dialog needs no switcher inside it — the row you pressed has
   already answered which list you wanted.

   That replaces the single combobox that stood here, which listed groups and
   people together behind one "Add groups or people" placeholder. One field for
   two questions meant the answers came back as one undifferentiated line of
   badges, and the commonest edit — "which groups is this about" — started by
   filtering a list of a thousand names down to the twenty-one that were not.

   The two are still separate in the MODEL for the reason they are separate
   here: groups follow whoever is in them on the day, and a named person is a
   person somebody has to remember to remove.

   --- NO EXCEPTIONS ON THIS SURFACE ----------------------------------------------

   `Add exception`, and the second pair of rows it opened, are gone (owner,
   18 Sep 2026). A rule that names groups AND takes some of them back out again
   is a shape a handful of tenants want and every reader has to hold in their
   head, and it doubled this section in a 400px panel to offer it. The trail
   builder still edits exceptions through the shared `WhoPicker`, and
   `RuleWho.exceptGroupIds` / `exceptUserIds` are untouched here — a rule that
   arrives holding one keeps it, and the card beside this panel reads it back
   ("Finance except Priya Sharma") through `whoSummary`. This pane simply mints
   no new ones.

   Empty means everyone the policy governs. That is said once, in the note, and
   only while nothing at all is chosen — a rule that names nobody is not
   unfinished, it inherits the policy's audience, and that is a fact about how
   evaluation works rather than a caption on a control. It is violet, not blue
   or amber: nothing is wrong, and the info blue on this panel is spent on the
   linter's findings, so a second blue box here would read as a finding.
   -------------------------------------------------------------------------- */

/* The Default group (rollout.ts `whoDefaultGroup`): not a directory group, but the answer "everyone the policy covers",
   which an empty Who already means. Ticked while nothing is named; ticking another group unticks it and the rule covers
   just those; unticking every group brings it back (owner, 25 Nov 2026: "Default, or pick groups"). */
const DEFAULT_GROUP: boolean = shows('whoDefaultGroup')
/* A rule whose Who is not chosen yet opens Choose groups with nothing ticked, Default included (rollout.ts
   `whoNoForcedDefault`; owner, 2 Dec 2026: "don't force the user to apply to everyone"). */
const NO_FORCED_DEFAULT: boolean = shows('whoNoForcedDefault')
/* A rule's Who is chosen in a pop-up, or in the rule panel when the bar's Who switch says Panel (who-place.ts; owner,
   28 Nov 2026: pop-up by default, the panel kept for testing). The policy audience keeps its pop-up. */
const DEFAULT_ID = '__default'
const DEFAULT_NAME = 'Default'

/** Which field of `RuleWho` a row edits. The except lists are not edited here. */
const FIELD: Record<WhoKind, WhoList> = { group: 'groupIds', user: 'userIds' }

const KIND_WORD: Record<WhoKind, { many: string; add: string; noun: string }> = {
  group: { many: 'Groups', add: 'Add groups', noun: 'groups' },
  user: { many: 'People', add: 'Add people', noun: 'people' },
}


export function WhoEditor({
  rule,
  audience,
  onPatch,
  others = [],
}: {
  rule: Rule
  /** The other rules that name people, to copy a Who from (owner, 14 Oct 2026). */
  others?: readonly { id: string; label: string; meta: string; who: RuleWho }[]
  /** The policy's own audience, for marking choices it does not govern. Never written here. */
  audience: Audience
  onPatch: (p: Partial<Rule>) => void
}) {
  const copyWho = useShows('copyWho')
  const store = useBrand()
  const resolve = useNameLookup()
  /* Which list the dialog is open on, and which of its two views it opens in:
     View opens on the chosen names, Edit and Add on the whole list. */
  const [picking, setPicking] = useState<{ kind: WhoKind; view: DialogView } | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const WHO_IN_PANEL = useWhoInPanel()

  const base: RuleWho = normaliseWho(rule.who) ?? { groupIds: [], userIds: [] }
  const ids = (kind: WhoKind): string[] => base[FIELD[kind]] ?? []
  /* Spread, so an exception a rule arrived with survives an edit here. A name chosen here comes off the exceptions,
     though: this surface neither shows nor edits them, and one held both ways made the rule cover nobody (23 Nov 2026
     audit, rule-gaps.ts `who`). */
  const EXCEPT = { group: 'exceptGroupIds', user: 'exceptUserIds' } as const
  const write = (kind: WhoKind, next: string[]) => {
    const except = (base[EXCEPT[kind]] ?? []).filter((id) => !next.includes(id))
    onPatch({ who: normaliseWho({ ...base, [FIELD[kind]]: next, [EXCEPT[kind]]: except }) })
  }
  /* A refused save's reason under the Who, when the rule covers nobody (rule-gaps.ts). */
  const whoGap = gapText(useRuleGaps(), rule.id, 'who')

  const named = ids('group').length + ids('user').length
  const outside = outsideAudience(audience, ids('group'), ids('user'), store.users)

  /* A chip's remove button goes with the chip, and focus falls to the page.
     On the page, Delete deletes the selected RULE. This is the backstop that
     keeps focus in this section, where the board's rule keys stand down. */
  const keepFocus = () =>
    requestAnimationFrame(() => {
      const el = box.current
      const at = document.activeElement
      if (el && (at === null || at === document.body)) el.focus({ preventScroll: true })
    })

  const row = (kind: WhoKind) => (
    <WhoRow
      key={kind}
      kind={kind}
      faces={ids(kind).map((id) => ({ kind, key: id, name: resolve(kind, id) ?? `deleted · ${id}` }))}
      outside={kind === 'group' ? outside.groups.length : outside.users.length}
      onOpen={(view) => setPicking({ kind, view })}
    />
  )

  /* Nothing chosen: the If section's empty state, in the same shape (owner,
     22 Sep 2026: "change the empty state of the Who part similar to the If
     part"). A mark, what is
     missing, the one fact that matters — an empty who covers everyone the
     policy does — and the two ways in as the If's text adders.

     It replaces a violet note of two sentences over two half-width doors.

     Once either kind holds a name, BOTH are rows (owner, 22 Sep 2026: "if we
     add groups, don't show the people as a button — add an empty state with a
     one-liner, nothing added yet, with an add button inside"). The empty kind
     says so in the row, at the row's height, with its Add inside it, so the
     section reads as two fields of one form, one filled and one not. */
  /* "Default" in the group list stands for everyone (rollout.ts `whoDefaultGroup`; owner, 25 Nov 2026: "by default only
     show that selected, add a default group in the group list"). Nothing named reads as the Groups row holding Default,
     beside an empty People row, rather than the "Applies to everyone" empty state. */
  const pair =
    named === 0 && rule.whoOpen ? (
      /* Not chosen yet (`Rule.whoOpen`, rollout `whoStartsEmpty`): the If section's empty state, asking the question.
         Nothing is assumed, so no Default row stands in the Groups field until the admin puts it there. */
      <div className="bb__ifblank bb__whoblank">
        <span className="bb__ifblank__mark" aria-hidden>
          <Users size={18} strokeWidth={1.8} />
        </span>
        <h4>Choose who this rule is for</h4>
        {/* Two lines, the Default on its own (owner, 1 Dec 2026: "make it two liner. Move the default part down"). */}
        <p className="bb__whoblank__line">
          Add groups or people.
          <br />
          Default covers everyone on this policy.
        </p>
        <div className="bb__ifblank__acts">
          {(['group', 'user'] as WhoKind[]).map((kind) => (
            <button key={kind} type="button" className="bb__ifadd" onClick={() => setPicking({ kind, view: 'all' })}>
              <Plus size={11} strokeWidth={2.4} aria-hidden />
              {KIND_WORD[kind].add}
            </button>
          ))}
        </div>
      </div>
    ) : named === 0 && DEFAULT_GROUP ? (
      <div className="bb__whorows">
        <WhoRow kind="group" faces={[{ kind: 'group', key: DEFAULT_ID, name: DEFAULT_NAME }]} outside={0} onOpen={() => setPicking({ kind: 'group', view: 'all' })} />
        <EmptyWhoRow kind="user" onAdd={() => setPicking({ kind: 'user', view: 'all' })} />
      </div>
    ) : named === 0 ? (
      /* The If section's empty state, in its shape (owner, 22 Sep 2026, and again 19 Oct: "we have a different empty
         state for this one … like we have in condition"), with the answer it stands for as its heading — Everyone
         (owner, 14 Oct 2026: "show the Who part with Everyone so the user can easily understand"): the mark, the
         answer, one quiet line, and the two kinds' Adds as the If's text adders. */
      <div className="bb__ifblank bb__whoblank">
        <span className="bb__ifblank__mark" aria-hidden>
          <Users size={18} strokeWidth={1.8} />
        </span>
        {/* The default in full, and what narrows it (owner, 19 Oct 2026: "say the full line … by default it applies to
            everyone, and a related sub-heading like add users or groups"). */}
        <h4>Applies to everyone by default</h4>
        <p className="bb__whoblank__line">Add groups or people to narrow it</p>
        <div className="bb__ifblank__acts">
          {(['group', 'user'] as WhoKind[]).map((kind) => (
            <button key={kind} type="button" className="bb__ifadd" onClick={() => setPicking({ kind, view: 'all' })}>
              <Plus size={11} strokeWidth={2.4} aria-hidden />
              {KIND_WORD[kind].add}
            </button>
          ))}
        </div>
      </div>
    ) : (
      <div className="bb__whorows">
        {(['group', 'user'] as WhoKind[]).map((kind) =>
          ids(kind).length > 0 ? (
            row(kind)
          ) : (
            <EmptyWhoRow key={kind} kind={kind} onAdd={() => setPicking({ kind, view: 'all' })} />
          ),
        )}
      </div>
    )

  const dialog = (
    <WhoDialog
      kind={picking?.kind ?? 'group'}
      open={picking !== null}
      startView={picking?.view ?? 'all'}
      chosen={picking ? ids(picking.kind) : []}
      /* What the rule would cover if this list were emptied — the footer says
         "Apply to everyone" only when that is what saving would do. */
      otherCount={picking ? named - ids(picking.kind).length : 0}
      audience={audience}
      inline={WHO_IN_PANEL}
      startsEmpty={!!rule.whoOpen}
      onClose={() => setPicking(null)}
      onSave={(next) => {
        if (picking) write(picking.kind, next)
        setPicking(null)
      }}
    />
  )
  /* In the panel (rollout `whoInPanel`), choosing takes over the WHOLE rule panel until Back, Cancel or Save (owner,
     28 Nov 2026: "change the full right-side panel … at least for the Who part"). Portalled into the panel itself. */
  const inPanel = WHO_IN_PANEL && picking !== null
  const [host, setHost] = useState<HTMLElement | null>(null)
  useEffect(() => {
    setHost(inPanel ? (box.current?.closest<HTMLElement>('.bb__insp') ?? null) : null)
  }, [inPanel])

  return (
    <div className="bb__who" ref={box} tabIndex={-1} onClickCapture={keepFocus}>
      {pair}
      {inPanel && host && createPortal(dialog, host)}
      {whoGap && (
        <p className="bb__gap" role="alert" tabIndex={-1}>
          {GAP_CARDS ? (
            <span className="bb__gap__text">
              <b className="bb__gap__title">{whoGap}</b>
              <span className="bb__gap__more">Add a group or a person, or pick Default for everyone on this policy.</span>
            </span>
          ) : (
            whoGap
          )}
        </p>
      )}

      {/* Copy, not link: the same people and groups as another rule, then this rule's own to change. */}
      {others.length > 0 && copyWho && !inPanel && (
        <div className="bb__whocopy">
          <Picker
            label="Copy who from another rule"
            size="md"
            width="fill"
            value={null}
            placeholder="Copy from another rule"
            options={others.map((o) => ({ value: o.id, label: o.label, meta: o.meta }))}
            onChange={(id) => {
              const from = others.find((o) => o.id === id)
              if (from) onPatch({ who: normaliseWho({ groupIds: [...from.who.groupIds], userIds: [...from.who.userIds] }) })
            }}
          />
        </div>
      )}

      {!WHO_IN_PANEL && dialog}
    </div>
  )
}

/* --- Who a POLICY governs: its audience, at the start node ---------------------

   Owner, 13 Oct 2026: a policy's groups are seen and changed at the builder's
   start node, beside its applications. The same two entities and the same
   dialog as a rule's Who, but it writes `Policy.audience`. Nothing chosen is
   "Everyone". It reports every change up and does not save. */
export function AudienceEditor({ audience, onChange }: { audience: Audience; onChange: (next: Audience) => void }) {
  const resolve = useNameLookup()
  const [picking, setPicking] = useState<{ kind: WhoKind; view: DialogView } | null>(null)
  const ids = (kind: WhoKind): string[] => (audience.everyone ? [] : kind === 'group' ? audience.groupIds : audience.userIds)
  const named = ids('group').length + ids('user').length

  const write = (kind: WhoKind, next: string[]) => {
    const groupIds = kind === 'group' ? next : ids('group')
    const userIds = kind === 'user' ? next : ids('user')
    onChange(groupIds.length + userIds.length === 0 ? EVERYONE : { everyone: false, groupIds, userIds })
  }

  return (
    <div className="bb__who bb__aud">
      {named === 0 && (
        <p className="bb__aud__all">
          <Users size={14} strokeWidth={1.9} aria-hidden />
          Everyone
        </p>
      )}
      <div className="bb__whorows">
        {(['group', 'user'] as WhoKind[]).map((kind) =>
          ids(kind).length > 0 ? (
            <WhoRow
              key={kind}
              kind={kind}
              faces={ids(kind).map((id) => ({ kind, key: id, name: resolve(kind, id) ?? `deleted · ${id}` }))}
              outside={0}
              onOpen={(view) => setPicking({ kind, view })}
            />
          ) : (
            <EmptyWhoRow key={kind} kind={kind} onAdd={() => setPicking({ kind, view: 'all' })} />
          ),
        )}
      </div>

      <WhoDialog
        kind={picking?.kind ?? 'group'}
        open={picking !== null}
        startView={picking?.view ?? 'all'}
        chosen={picking ? ids(picking.kind) : []}
        otherCount={picking ? named - ids(picking.kind).length : 0}
        audience={EVERYONE}
        subject="policy"
        onClose={() => setPicking(null)}
        onSave={(next) => {
          if (picking) write(picking.kind, next)
          setPicking(null)
        }}
      />
    </div>
  )
}

/* --- One entity, one row -------------------------------------------------------

   A row says its kind and what it holds, and ends in its two actions: View
   opens the dialog on the chosen names, Edit on the whole list with them
   ticked (owner, 22 Sep 2026: "for the groups add a View and an Edit button
   both"). Icon only, each named on hover (owner, the same day: "add icon only
   button") — the eye and the pencil, and the empty row's +. It was one button
   that always opened on View, with adding and removing a step inside.

   Faces, each named on hover, rather than a line of names (owner, 21 Sep 2026:
   "no need to show the full name — add the avatar, and on hover the user can
   see the full name"). A stack holds five and a count, and View names every
   one. */
type DialogView = 'chosen' | 'all'

function WhoRow({
  kind,
  faces,
  outside,
  onOpen,
}: {
  kind: WhoKind
  faces: FaceItem[]
  /** How many of these the POLICY does not govern. Included lists only. */
  outside: number
  onOpen: (view: DialogView) => void
}) {
  const Ico = kind === 'group' ? Users : UserRound
  const word = KIND_WORD[kind]
  return (
    <div className="bb__whorow is-set">
      <span className="bb__whorow__ico" aria-hidden>
        <Ico size={14} strokeWidth={1.9} />
      </span>
      <span className="bb__whorow__label">{word.many}</span>
      <span className="bb__whorow__val">
        {/* Counts (rollout.ts `whoCount`): the number in link blue, and a press on it is the review the eye opened. */}
        {WHO_COUNT ? (
          <button type="button" className="bb__whorow__count" aria-label={`View ${word.noun}: ${countWord(kind, faces.length)}`} onClick={() => onOpen('chosen')}>
            {countWord(kind, faces.length)}
          </button>
        ) : (
          <FaceStack faces={faces} />
        )}
      </span>
      {outside > 0 && (
        <span title="This policy does not govern them, so this rule can never decide one of their sign-ins.">
          <Badge tone="notice">{outside} outside</Badge>
        </span>
      )}
      <span className="bb__whorow__acts">
        {!WHO_COUNT && <IconButton size="sm" tone="ghost" icon={Eye} label={`View ${word.noun}`} onClick={() => onOpen('chosen')} />}
        <IconButton size="sm" tone="ghost" icon={Pencil} label={`Edit ${word.noun}`} onClick={() => onOpen('all')} />
      </span>
    </div>
  )
}

/* The other kind, while this one holds names: the same row, empty, with its
   Add inside it. */
function EmptyWhoRow({ kind, onAdd }: { kind: WhoKind; onAdd: () => void }) {
  const Ico = kind === 'group' ? Users : UserRound
  const word = KIND_WORD[kind]
  return (
    <div className="bb__whorow is-empty">
      <span className="bb__whorow__ico" aria-hidden>
        <Ico size={14} strokeWidth={1.9} />
      </span>
      <span className="bb__whorow__label">{word.many}</span>
      <span className="bb__whorow__val">None added yet</span>
      <span className="bb__whorow__acts">
        <IconButton size="sm" tone="ghost" icon={Plus} label={word.add} onClick={onAdd} />
      </span>
    </div>
  )
}

/* --- Viewing, then choosing, in one dialog ----------------------------------------

   One dialog, two views of one list (owner, 21 Sep 2026). A row that already
   holds names opens on THE CHOSEN ONLY: who this rule is about, each with a
   remove, and "Add groups" to go on to the whole list. The whole list is the
   second view, and "View N selected" brings you back. Picking one group from
   the top of twenty-one and one from the bottom used to leave the two ticks a
   scroll apart, with no way to see the answer in one place.

   A kind with nothing chosen opens straight on the whole list — there is
   nothing to view yet.

   It keeps its own draft and commits on Save, which is the one place in this
   panel where that is true: everything else writes as it is touched because
   the board has a save bar over the whole policy, and a dialog with a Cancel
   that did not cancel would be a lie.
   -------------------------------------------------------------------------- */
function WhoDialog({
  open,
  kind,
  startView,
  chosen,
  otherCount,
  audience,
  subject = 'rule',
  inline = false,
  startsEmpty = false,
  onClose,
  onSave,
}: {
  /** The rule's Who has not been chosen yet (`Rule.whoOpen`): nothing is ticked, Default included, until the admin picks. */
  startsEmpty?: boolean
  /** Drawn in the rule panel itself, in place of the Groups / People rows, rather than as a pop-up (rollout
      `whoInPanel`). The same draft, views and Cancel / Save. */
  inline?: boolean
  open: boolean
  kind: WhoKind
  /** Where it opens when there is something chosen: View's list, or Edit's. */
  startView: DialogView
  chosen: string[]
  /** How many are named in the OTHER included list, for what the footer offers. */
  otherCount: number
  audience: Audience
  /** What the list is for. A rule by default. */
  subject?: 'rule' | 'policy'
  onClose: () => void
  onSave: (ids: string[]) => void
}) {
  const store = useBrand()
  const [q, setQ] = useState('')
  const [draft, setDraft] = useState<string[]>(chosen)
  const [view, setView] = useState<DialogView>(chosen.length > 0 ? startView : 'all')
  /* Whether "nothing chosen" means Default, picked on purpose, or has not been answered yet (`NO_FORCED_DEFAULT`). */
  const asksFirst = NO_FORCED_DEFAULT && startsEmpty
  const [defaultPicked, setDefaultPicked] = useState(!asksFirst)

  /* The seed as a string: `chosen` is a fresh array on every render of the
     panel behind this dialog, so depending on it directly would discard the
     ticks somebody had just made every time anything in the policy moved. */
  const seed = chosen.join(',')
  useEffect(() => {
    if (!open) return
    setDraft(seed === '' ? [] : seed.split(','))
    setView(seed === '' ? 'all' : startView)
    setQ('')
    setDefaultPicked(!asksFirst)
  }, [open, seed, startView, asksFirst])

  const word = KIND_WORD[kind]
  const query = q.trim().toLowerCase()
  const every: WhoOption[] =
    kind === 'group'
      ? store.groups.map((g) => ({ id: g.id, name: g.name, meta: `${g.memberCount.toLocaleString()} members`, empty: g.memberCount === 0, hay: g.name }))
      : store.users.map((u) => ({ id: u.id, name: u.name, meta: u.email, empty: false, hay: `${u.name} ${u.email}` }))
  const matches = (r: WhoOption) => !query || r.hay.toLowerCase().includes(query)
  const rows = every.filter(matches)
  /* The chosen view lists the DRAFT, in the order it was chosen, and keeps a
     name the directory no longer has so it can still be removed. */
  const chosenRows = draft
    .map((id): WhoOption => every.find((r) => r.id === id) ?? { id, name: `deleted · ${id}`, meta: '', empty: false, hay: id })
    .filter(matches)

  const outside = outsideAudience(
    audience,
    kind === 'group' ? draft : [],
    kind === 'user' ? draft : [],
    store.users,
  )
  const isOutside = (id: string) => (kind === 'group' ? outside.groups : outside.users).includes(id)

  const toggle = (id: string) => {
    setDefaultPicked(false)
    setDraft((now) => (now.includes(id) ? now.filter((x) => x !== id) : [...now, id]))
  }

  /* Scoped to the rows the list is SHOWING, and the label says so: with a
     search typed, "Select all 4 matching" leaves the rest alone. A toggle, not
     a one-way button — ticking twenty-one groups by accident is a plausible
     slip and the way back cannot be twenty-one clicks. */
  const allOn = rows.length > 0 && rows.every((r) => draft.includes(r.id))
  const setMany = () =>
    setDraft(allOn ? draft.filter((x) => !rows.some((r) => r.id === x)) : [...new Set([...draft, ...rows.map((r) => r.id)])])

  /* Nothing ticked and Default not picked either: the rule's Who is still unanswered, so Save waits. */
  const unanswered = asksFirst && draft.length === 0 && !defaultPicked
  const everyone = draft.length === 0 && otherCount === 0 && !unanswered
  /* A rule's group list leads with Default while no person is named, so it can stand for everyone (`whoDefaultGroup`). */
  const withDefault = DEFAULT_GROUP && kind === 'group' && subject === 'rule' && otherCount === 0
  const go = (v: 'chosen' | 'all') => {
    setView(v)
    setQ('')
  }

  /* The badges both views print. Both inform and neither blocks: a redundant
     or unusual choice is legal and is sometimes deliberate. */
  const marks = (r: WhoOption) => (
    <>
      {r.empty && (
        <span title="Nobody is in this group today, so a rule that names it decides nothing.">
          <Badge tone="system">Empty</Badge>
        </span>
      )}
      {isOutside(r.id) && (
        <span title="This policy does not govern them, so this rule can never decide one of their sign-ins.">
          <Badge tone="notice">Outside</Badge>
        </span>
      )}
    </>
  )

  const title = view === 'chosen' ? `${word.many} in this ${subject}` : `Choose ${word.noun}`
  const footer = (
    <>
      <Button variant="ghost" size={inline ? 'sm' : undefined} onClick={onClose}>
        Cancel
      </Button>
      {/* In the panel, not orange: the panel's Save rule is the view's one orange button. */}
      <Button
        variant={inline ? 'secondary' : 'brand'}
        size={inline ? 'sm' : undefined}
        blocked={unanswered ? `Choose ${word.many.toLowerCase()}, or Default for everyone on this policy` : undefined}
        onClick={() => !unanswered && onSave(draft)}
      >
        {everyone && !asksFirst ? 'Apply to everyone' : 'Save'}
      </Button>
    </>
  )

  const body =
      view === 'chosen' ? (
        <div className="bb__whopick">
          {/* The count, and the way on to the whole list, on one line above the
              names they are about. */}
          <div className="bb__whobar">
            <span>{draft.length === 0 ? `No ${word.noun} chosen` : `${draft.length} selected`}</span>
            <Button variant="secondary" size="sm" icon={Plus} onClick={() => go('all')}>
              {word.add}
            </Button>
          </div>

          {/* A search only once the list is long enough to need one. */}
          {draft.length > 8 && (
            <SearchBox block value={q} onChange={setQ} placeholder={`Search the chosen ${word.noun}`} label={`Search the chosen ${word.noun}`} />
          )}

          {draft.length === 0 ? (
            <p className="bb__whopick__lede">Nothing chosen, so the rule covers everyone the policy governs.</p>
          ) : (
            <ul className="bb__wholist" aria-label={`${word.many} in this ${subject}`}>
              {chosenRows.length === 0 && <NoMatches compact noun={word.noun} query={q} onClear={() => setQ('')} />}
              {chosenRows.map((r) => (
                <li key={r.id} className="bb__whoitem is-view">
                  <Face kind={kind} name={r.name} decorative />
                  <b>{r.name}</b>
                  <em>{r.meta}</em>
                  {marks(r)}
                  <IconButton icon={X} size="sm" tone="ghost" label={`Remove ${r.name}`} onClick={() => toggle(r.id)} />
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <div className="bb__whopick">
          {/* Back to the chosen list, once there is one to go back to. */}
          {draft.length > 0 ? (
            <button type="button" className="bb__whoback" onClick={() => go('chosen')}>
              <ArrowLeft size={14} strokeWidth={2} aria-hidden />
              View {draft.length} selected
            </button>
          ) : withDefault ? null : (
            <p className="bb__whopick__lede">Leave this empty and the rule covers everyone the policy governs.</p>
          )}

          <SearchBox
            block
            value={q}
            onChange={setQ}
            placeholder={kind === 'group' ? 'Search groups' : `Search the ${store.users.length} people listed`}
            label={kind === 'group' ? 'Search groups' : 'Search people'}
          />

          {/* Select-all ABOVE the list rather than in it: a checkbox whose job is
              to tick the other checkboxes reads as one of them, and a row at the
              top of a scroller scrolls away. */}
          {rows.length > 0 && (
            <div className="bb__whoall">
              <button type="button" onClick={setMany}>
                {allOn ? `Clear ${rows.length}` : query ? `Select all ${rows.length} matching` : `Select all ${rows.length}`}
              </button>
            </div>
          )}

          <div className="bb__wholist" role="group" aria-label={word.many}>
            {/* Default first, ticked while no group is: pressing it clears the groups, and the rule covers everyone. */}
            {withDefault && !query && (
              <button
                type="button"
                role="checkbox"
                aria-checked={draft.length === 0 && defaultPicked}
                className={`bb__whoitem${draft.length === 0 && defaultPicked ? ' is-on' : ''}`}
                onClick={() => {
                  setDraft([])
                  setDefaultPicked(true)
                }}
              >
                <span className="bx-tick" aria-hidden>
                  {draft.length === 0 && defaultPicked && <Check size={12} strokeWidth={3} />}
                </span>
                <Face kind="group" name={DEFAULT_NAME} decorative />
                <b>{DEFAULT_NAME}</b>
                <em>Everyone the policy covers</em>
              </button>
            )}
            {rows.length === 0 && <NoMatches compact noun={word.noun} query={q} onClear={() => setQ('')} />}
            {rows.map((r) => {
              const on = draft.includes(r.id)
              return (
                <button
                  key={r.id}
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  className={`bb__whoitem${on ? ' is-on' : ''}`}
                  onClick={() => toggle(r.id)}
                >
                  <span className="bx-tick" aria-hidden>
                    {on && <Check size={12} strokeWidth={3} />}
                  </span>
                  <Face kind={kind} name={r.name} decorative />
                  <b>{r.name}</b>
                  <em>{r.meta}</em>
                  {marks(r)}
                </button>
              )
            })}
          </div>

          {/* Only where it is true: `unlistedUsers` is a count with no rows
              behind it, so the search can only ever reach the loaded rows. */}
          {kind === 'user' && store.unlistedUsers > 0 && (
            <p className="bb__whopick__note">
              {store.users.length} of {(store.users.length + store.unlistedUsers).toLocaleString()} listed. The rest can be
              reached by naming a group.
            </p>
          )}
        </div>
      )

  if (inline)
    return open ? (
      <section className="bb__whoinline" aria-label={title}>
        <header className="bb__whoinline__head">
          <IconButton icon={ArrowLeft} size="sm" tone="ghost" label="Back to the rule" onClick={onClose} />
          <b>{title}</b>
        </header>
        {body}
        <footer className="bb__whoinline__foot">{footer}</footer>
      </section>
    ) : null

  return (
    <Modal open={open} onClose={onClose} title={title} width={560} footer={footer}>
      {body}
    </Modal>
  )
}

/** A row either view can draw: a group or a person, with what to search it by. */
interface WhoOption {
  id: string
  name: string
  meta: string
  empty: boolean
  hay: string
}
