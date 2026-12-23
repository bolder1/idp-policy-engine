import { motion, useReducedMotion } from 'motion/react'
import { ADMIN_WORDS, USER_WORDS } from '../toggle-words'
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useEffect } from 'react'
import {
  ArrowLeft,
  BellRing,
  Check,
  ChevronRight,
  CircleAlert,
  Compass,
  CreditCard,
  Fingerprint,
  Grid3x3,
  HelpCircle,
  KeyRound,
  LifeBuoy,
  type LucideIcon,
  Mail,
  MessageSquare,
  Pencil,
  Phone,
  RectangleEllipsis,
  ShieldCheck,
  Settings,
  Smartphone,
  SlidersHorizontal,
  Star,
} from 'lucide-react'

import { Badge, Button, Callout, Confirm, Drawer, IconButton, MenuButton, Note, SearchBox, TipDot, Toggle } from '../kit'
import {
  AUTH_GENERAL_SEED,
  GENERAL_SAVE,
  USER_TWO_STEP_SWITCH,
  VERIFICATION_RULES_DRAWER,
  userSwitchShown,
  userTwoStepOn,
  type AuthGeneral,
} from './auth-general'
import { GeneralSettings, GeneralSettingsDrawer, GeneralSettingsTab } from './auth-general-settings'
import { MethodsTour } from '../tour/MethodsTour'
import { NEW_LAYOUT, SETTING_WAS } from '../tour/methods-tour'
import { PASSKEYS_APART, SHEET_FIXES, methodBlocker, type AuthMethod } from '../methods'
import { shows } from '../rollout'
import { useBrand, type Role } from '../store'
import { useConsoleVersion } from '../console/version'
import { PasswordTab } from '../console/settings/PasswordTab'
import { ProposedGeneralSettings } from '../console/settings/ProposedGeneralSettings'
import { EmptyState, NoMatches } from '../empty'
import { MethodIcon, RecoveryTab } from './recovery'
import { EnrolForm, MethodLinks, ProfileFacts, UserMethodCard } from './user-config'
import {
  GRID_SHAPE,
  PROFILE,
  PROFILE_LABEL,
  activateIn,
  configuredMethodIds,
  enrolIssue,
  enrolShapeFor,
  gridShapeFrom,
  profileFieldsFor,
  readyFor,
  type GridShape,
  type UserEnrolment,
} from '../user-methods'
import { ActiveMethod } from './active-method'
import { SettingField } from '../setting-field'
import { ConfigFields } from './method-forms'
import { configFor, invalidFields, missingFields, setField, storeSecrets, type ConfigField } from '../method-config'
import { firstFocus, focusSetting, isNewVisit } from '../console/settings/arrive'
import { channelForSetting, familySettingKey, familySettingsFor, methodSettingsFor, readFamilySetting, settingKey, type MfaValue, type MfaValues } from '../mfa-join'
import { fieldValue, type MfaSetting } from '../mfa-settings'
import {
  LINK_SCREENS,
  backLabel,
  canServeAsDefault,
  cantSendNote,
  clampVerify,
  familyRow,
  firstDefaultable,
  hasConfigPage,
  noBalanceWarning,
  pageKey,
  poolChip,
  resolveDefault,
  rowTarget,
  setupTargetFor,
  standingBalanceWarning,
  tokenButtonLabel,
  turnOffPlan,
  type FamilyRow,
  type PanelPage,
} from './auth-panel'
import { DISPLAY_TOKEN_METHOD_ID, assignedCount, tokensOf } from '../hardware-tokens'
import { NPS_SERVERS, setupCardFor, setupReady } from '../setup-guide'
import { AppSetupCard, NpsSetupCard } from './setup-card'
import { useLeaveGuard } from '../leave-guard'
import { compactClass, usePageWidth } from '../page-width'
import { WidthSwitch } from './page-bar'
import { SHOWCASE } from '../showcase'
import { chainStatus, chainsSaid, takesCaChain } from './ca-chain'
import { CaChainDrawer } from './ca-chain-drawer'
import { useCaChains } from './ca-chains'

/** Tabs go without icons for now (rollout `tabsIconless`, Design only; owner, 17 Dec 2026). */
const TAB_ICONLESS = shows('tabsIconless')

/* -----------------------------------------------------------------------------
   Authentication methods · final.

   Two decisions separate this from every earlier version, and both came from
   looking at two real screens side by side.

   FIRST, the shape. The shipping console files eleven families down a vertical
   rail and then shows you every method in the tenant at once; our V5 put
   twenty-one methods in one flat table. Both make you read the whole catalogue
   to answer a question about one family. Here the Methods tab is a list of
   ELEVEN CATEGORIES and nothing else — you pick the family you came for, and
   the methods inside it slide over. Eleven rows you can take in at a glance
   beats twenty-one you have to filter.

   SECOND, the depth. Enable and disable live in the slide-over, next to the
   method they act on, not on the category. A toggle on a category would have to
   mean "all of them", which is a decision nobody wants to make by accident.

   The visual language is lifted from the deployed prototype's V2 — 72px rows, a
   36px colour tile, the usage line under the name, the count chip in the
   section head, and the slide-over the variation is named after — with the tab
   bar turned horizontal, which is the one change the brief asked for. Colours come from the tint tokens rather than inline
   hex, because the prototype's palette is light-theme only.

   Two tabs, because the brief says two: Methods and Recovery. Recovery renders
   V5's component unchanged.
   -------------------------------------------------------------------------- */

type Tab = 'methods' | 'recovery' | 'general' | 'password'

/* The Proposed console holds every two-step setting here and the password rules too, on a fourth tab (spec
   2026-11-28-console-round2-one-home, 5.1). Today's tabs, panes and save are untouched. */
const CONSOLE_PROPOSED: boolean = shows('consoleProposed')

/* Each tab carries an icon, as the zone page's tabs do: one tab spec across the product.

   General settings is the third (owner, 21 Oct 2026: "also add a general settings tab side by side to compare our
   choices"): the tenant's verification rules on the page itself, beside the slide-over that held them
   (VERIFICATION_RULES_DRAWER in auth-general.ts, off, so the tab is the way in). */
const TABS: { id: Tab; label: string; icon: LucideIcon }[] = [
  { id: 'methods', label: 'Methods', icon: ShieldCheck },
  { id: 'recovery', label: 'Recovery', icon: LifeBuoy },
  { id: 'general', label: 'General settings', icon: SlidersHorizontal },
  { id: 'password', label: 'Password', icon: KeyRound },
]

/* The eleven families, in the order the shipping console's rail lists them, so
   an admin moving between the two screens finds them in the same place. */
interface Family {
  channel: string
  blurb: string
  icon: LucideIcon
  tint: string
  /* What sits in the tip beside the name: what the family holds, what it needs
     and what it costs. Every row carries its `blurb` as a line and this as the
     detail — the line to scan by, the detail for the row a reader stops on. */
  detail: string
  /* Newly added to the product. Drives the pill and the position — a new
     integration nobody scrolls to is a new integration nobody knows about. The
     row itself stays white; see the note in the stylesheet for why.

     Worth saying out loud because it is the trap this kind of marker falls
     into: `isNew` has no end date, so it stays true until somebody remembers to
     delete it. Six months of that and every row is new, which is the same as no
     row being new. It wants an expiry — `newUntil: '2026-11-01'` — before more
     than one family carries it. */
  isNew?: boolean
}

const FAMILIES: Family[] = [
  /* Eleven. There is no Password family, and briefly there was.

     Grouping exists because SMS holds three methods that share a gateway, a
     balance and an OTP length — open the card and you are configuring one
     thing. The three ways a session starts share none of that: a password, a
     passkey and a mailed link have nothing in common except the moment they
     happen. A card called Password holding all three would be a bundle whose
     only member in common is the position of the row.

     So they are rows, beside the cards rather than inside one. */
  {
    channel: 'SMS',
    blurb: 'One-time codes and links sent to the phone number on the account.',
    detail: SHEET_FIXES
      ? 'A 4- to 8-digit code, a link to accept or deny the sign-in, or one code sent by text message and email at once. Each message draws on the SMS transactions, and a text message is the easiest factor to intercept.'
      : 'A 4 to 8 digit code, a link to accept or deny the sign-in, or one code sent by text and email at once. Each message draws on the SMS transactions, and a text is the easiest factor to intercept.',
    icon: MessageSquare,
    tint: 'green',
  },
  {
    channel: 'Email',
    blurb: SHEET_FIXES ? "One-time codes and links sent to the user's email address." : 'One-time codes and links sent to a mailbox the user already reads.',
    detail: SHEET_FIXES
      ? 'A 4- to 8-digit code, a link to accept or deny the sign-in, or a code to the backup address, which also works for recovery. Only ever as strong as the mailbox behind it.'
      : 'A 4 to 8 digit code, a link to accept or deny the sign-in, or a code to the backup address, which also works for recovery. Only ever as strong as the mailbox behind it.',
    icon: Mail,
    tint: 'blue',
  },
  {
    channel: 'Authenticator App',
    blurb: 'Time-based codes from Google, Microsoft or Authy — no network needed.',
    detail:
      'The user scans a QR code once, then the app makes a new 6-digit code every 30 seconds on the phone, so nothing is sent at sign-in. Microsoft Push is the exception: it sends an approval through an Azure NPS server.',
    icon: Smartphone,
    tint: 'teal',
  },
  {
    channel: 'miniOrange Authenticator',
    blurb: 'Our own app: push approval, a code, or a barcode scan.',
    detail: SHEET_FIXES
      ? 'A push to accept or deny in one tap, a 6- to 8-digit code, or a barcode scanned off the sign-in screen. The one app where both ends are ours, so its push can require a fingerprint or number matching.'
      : 'A push to accept or deny in one tap, a 6 to 8 digit code, or a barcode scanned off the sign-in screen. The one app where both ends are ours, so its push can require a fingerprint or number matching.',
    icon: BellRing,
    tint: 'indigo',
  },
  {
    channel: 'RSA Authenticator',
    blurb: 'SecurID tokencodes, softtokens and push, via RSA Authentication Manager.',
    detail:
      'Accepts whichever the user holds: a SecurID tokencode, an RSA display token, or a push. Codes are checked by RSA Authentication Manager, so the connection to it has to be set up before anything can be verified.',
    icon: RectangleEllipsis,
    tint: 'slate',
    isNew: true,
  },
  {
    channel: 'Call Verification',
    blurb: 'An automated voice call reading the code aloud.',
    detail:
      'Calls the phone number on the account and reads out a 4-digit code. Useful where a text does not arrive, and each call draws on the call transactions.',
    icon: Phone,
    tint: 'amber',
  },
  {
    channel: 'Hardware Token',
    blurb: 'A physical device the user carries and the tenant assigns.',
    detail:
      'A Yubikey that types a one-time key, or a keyfob showing a rotating code. A token does nothing until it is assigned to a user by serial number.',
    icon: KeyRound,
    tint: 'slate',
  },
  {
    channel: 'Security Questions',
    blurb: 'Answers the user set at enrolment. Weak alone, useful as a fallback.',
    detail:
      'The user answers the questions they chose at enrolment. Answers can often be guessed or looked up, so it is best kept as a fallback, and the same questions are used for recovery.',
    icon: HelpCircle,
    tint: 'slate',
  },
  {
    /* Biometrics, plural, and a family with two methods in it (owner, 21 Sep
       2026: "convert into a multi-card option, call it Biometrics… FIDO2 and
       DigitalPersona"). It was "Biometric", holding FIDO2 / Passkey alone, so
       the row was named for the method and carried its switch. With two it
       opens like SMS or Email — nothing here decides that, `familyRow` does. */
    channel: 'Biometrics',
    /* A second step, said so, beside the Passkeys row that signs in without a password (`passkeysApart`). */
    blurb: PASSKEYS_APART ? 'A second step: device biometrics, security keys or a fingerprint reader.' : 'Passkeys, security keys and fingerprint readers.',
    detail: PASSKEYS_APART
      ? "FIDO2 / Passkey is a second step after the password: the device's PIN, Face ID, fingerprint or Touch ID, or a FIDO2 security key, bound to the site it was made for. DigitalPersona reads a fingerprint on an HID DigitalPersona reader."
      : 'FIDO2 / Passkey uses a passkey on the device or a FIDO2 security key, unlocked with a fingerprint, face or PIN, and bound to the site it was made for. DigitalPersona reads a fingerprint on an HID DigitalPersona reader.',
    icon: Fingerprint,
    tint: 'indigo',
  },
  {
    channel: 'Grid Pattern',
    blurb: 'A personal grid card; the user reads a remembered path off it.',
    detail: SHEET_FIXES
      ? 'At setup the user picks a sequence of squares on a grid, then repeats it to sign in. Changing the grid size or the pattern length makes the user set their pattern up again.'
      : 'At setup the user picks a sequence of squares on a grid, then repeats it to sign in. Changing the grid size or the pattern length makes everyone set their pattern again.',
    icon: Grid3x3,
    tint: 'teal',
  },
  {
    channel: 'Smart Cards',
    blurb: 'A certificate on a physical card, presented by the browser.',
    detail: SHEET_FIXES
      ? 'The user inserts a CAC or PIV card and picks the certificate the browser presents. Trust comes from the issuing CA, so a revocation check is what stops a lost card from working.'
      : 'The user taps a CAC or PIV card and picks the certificate the browser presents. Trust comes from the issuing CA, so a revocation check is what stops a lost card from working.',
    icon: CreditCard,
    tint: 'blue',
  },
]

/* Which method the tenant starts on, and where it falls back to, is
   `firstDefaultable` and `resolveDefault` in auth-panel.ts: Email first, because
   a mailbox is the one delivery channel every account already has. */

/** Security Questions' "Questions to configure", as the person's form reads it. */
const KBA_LIMIT_KEY = settingKey('family', 'Security Questions', 'kba-limit')
const KBA_VERIFY_KEY = settingKey('family', 'Security Questions', 'kba-verify')

/* Search matches names only (the testers' sheet, 28 Nov 2026; the rollout table's `searchByName`): a primary row is
   found by its name, not by a word in its description. A family is found by its channel or a method's name in it, which
   were names already. */
const SEARCH_BY_NAME: boolean = shows('searchByName')
/** A method card's worded actions under its description, the switch alone at its end (rollout.ts methodActionsBelow). */
const ACTIONS_BELOW: boolean = shows('methodActionsBelow')
/** Every line (rollout `noBalanceFoot`): a method that cannot send says so in one red line at its card's foot. */
const NOBAL_FOOT: boolean = shows('noBalanceFoot')
/** No Note at the top of the drawer's Settings (rollout `authSettingsNoNote`). */
const SETTINGS_NO_NOTE: boolean = shows('authSettingsNoNote')
/** Every line (rollout `methodCardV2`): the panel's method card as head and foot, and the panel 640 wide. */
const METHOD_CARD_V2: boolean = shows('methodCardV2')
/** No "Was in …" beside a setting's name (rollout.ts noSettingWas). */
const NO_WAS: boolean = shows('noSettingWas')

/* Grid Pattern's Grid size and Pattern length, as the person's grid reads them (`methodsSheetFixes`, user-methods.ts
   `gridShapeFrom`): the admin's values, else the settings' own defaults. */
const GRID_SIZE_KEY = settingKey('family', 'Grid Pattern', 'grid-size')
const GRID_LENGTH_KEY = settingKey('family', 'Grid Pattern', 'grid-length')
const gridDefault = (id: string): MfaValue | undefined => {
  const s = familySettingsFor('Grid Pattern').find((x) => x.id === id)
  return s ? fieldValue(s.field) : undefined
}
const gridFor = (behaviour: MfaValues): GridShape =>
  SHEET_FIXES ? gridShapeFrom(behaviour[GRID_SIZE_KEY] ?? gridDefault('grid-size'), behaviour[GRID_LENGTH_KEY] ?? gridDefault('grid-length')) : GRID_SHAPE

export function AuthMethods({ role = 'admin' }: { role?: Role }) {
  const store = useBrand()
  const [width] = usePageWidth()
  const isUser = role === 'user'

  /* One list, and the two axes that narrow it.

     `use` is the filter: primary, second factor, recovery. Recovery is a filter
     VALUE rather than a fourth kind, because a method can be a second factor and
     a way back in at the same time. `use` says what a method is; `alsoRecovery`
     says what it can also do, and a row can honestly appear under both. */
  const [use, setUse] = useState<UseFilter>('all')

  const [consoleVersion] = useConsoleVersion()
  const proposed = CONSOLE_PROPOSED && consoleVersion === 'proposed'
  const routeTab = proposed && store.screen.name === 'methods' ? store.screen.tab : undefined
  const routeField = proposed && store.screen.name === 'methods' ? store.screen.field : undefined
  const [tab, setTab] = useState<Tab>(routeTab ?? 'methods')
  /* A new tab on the route (a search result) moves the page. */
  const [seenTab, setSeenTab] = useState<object>()
  if (isNewVisit(seenTab, store.screen)) {
    setSeenTab(store.screen)
    if (routeTab) setTab(routeTab)
  }
  const tabs = proposed ? TABS : TABS.filter((t) => t.id !== 'password')
  /* A tab the console no longer offers (Password, after the Console switch goes to Today) falls back to Methods. Only
     the Design line can flip the switch, so elsewhere the tab is always offered. */
  if (!tabs.some((t) => t.id === tab)) setTab('methods')
  const proposedSaves = proposed && (tab === 'general' || tab === 'password')
  /* What moved (tour/methods-tour.ts), for admins who knew the five 2-Factor Authentication pages: open
     or shut. The announcement above the tabs starts it, and nothing else does. */
  const [touring, setTouring] = useState(false)
  /* The announcement opens to its four points, and starts shut: one line and the tour until somebody asks.
     The kit's `Note` holds that open-or-shut itself, as its `more`. */
  /* The slider, as a stack of pages — a family, its settings, or a method's
     setup — deepest last. Empty closes it. See `PanelPage`. */
  const [panel, setPanel] = useState<PanelPage[]>([])
  /* A search result naming a method-family setting opens that family's settings page, where the row is. */
  const [seenScreen, setSeenScreen] = useState<object>()
  if (isNewVisit(seenScreen, store.screen)) {
    setSeenScreen(store.screen)
    const channel = routeTab === 'methods' && routeField ? channelForSetting(routeField) : undefined
    if (channel) setPanel([{ kind: 'settings', channel }])
  }

  /* Which mark a settings row wears at its end: the chevron every other row
     has, or a gear that says the row opens settings rather than a list. Only
     the mark changes — it keeps the row's right edge either way. See
     `gearRows` below. Deliberately not persisted: it is a comparison being
     made now, not a preference. */
  /* On in the showcase build — the owner's pick ("by default, gear on settings
     rows") — with the comparison switch hidden (see showcase.ts). */

  /* Arriving by a link that unmounted with its page — the Display tokens back
     link, above all — focus is on <body>. It goes to the Hardware Token row
     that page was opened from, or else the heading (15 Sep 2026). Only on
     arrival, and only when nothing has focus: a rail click keeps its row. */
  const heading = useRef<HTMLHeadingElement | null>(null)
  const cameFrom = store.screen.name === 'methods' ? store.screen.from : undefined
  useEffect(() => {
    const active = document.activeElement
    if (active && active !== document.body) return
    const row =
      cameFrom === 'display-tokens'
        ? document.querySelector<HTMLElement>('[data-channel="Hardware Token"] .bm8__open, [data-channel="Hardware Token"] button')
        : null
    ;(row ?? heading.current)?.focus({ preventScroll: true })
    // Arrival only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* From the store, not the screen. The screen unmounts on every tab change and
     every navigation; the catalogue, the tenant's settings and the person's own
     enrolment all commit as they change, so they have to outlive it. */
  const {
    methods,
    setMethods,
    enrolment,
    setEnrolment,
    mfaBehaviour: behaviour,
    setMfaBehaviour,
    methodConfig: savedConfig,
    setMethodConfig,
    setupChoice,
    setSetupChoice,
  } = store

  /* The tenant-wide default: the method a user is sent to when nothing else has
     been chosen for them. One at a time, so it is an id rather than a flag per
     method. A default that can no longer run moves on by the same rule that
     picks the first one (see `resolveDefault`), and the store is kept in step so
     the choice does not move again behind anybody's back. */
  const defaultMethod = resolveDefault(store.defaultMethodId, methods)
  const { defaultMethodId, setDefaultMethodId } = store
  useEffect(() => {
    if (defaultMethodId !== defaultMethod) setDefaultMethodId(defaultMethod)
  }, [defaultMethod, defaultMethodId, setDefaultMethodId])

  /* Turning a method off, when rules name it or it is the default nothing can
     replace, asks first. Kept after closing so the dialog's words hold while it
     animates out. */
  const [off, setOff] = useState<{ id: string; name: string; lines: string[] } | null>(null)
  const [offOpen, setOffOpen] = useState(false)

  /* CAC Card's CA chains slider: the tenant's chains, and Add CA chain over
     them. See ca-chain.ts. */
  const [caOpen, setCaOpen] = useState(false)

  const applyEnabled = (id: string, on: boolean) => {
    const m = methods.find((x) => x.id === id)
    if (!m) return
    /* Enabling writes both fields. `methodBlocker` reads `active` AND `allowed`,
       so writing only one leaves a method reporting "Not offered to end users"
       with nothing on this screen able to clear it. */
    setMethods((all) => all.map((x) => (x.id === id ? { ...x, active: on, allowed: on } : x)))
    if (on) {
      const warning = noBalanceWarning(m)
      if (defaultMethod === null && canServeAsDefault({ ...m, active: true, allowed: true })) {
        setDefaultMethodId(id)
        store.showToast(`Default is now ${m.name}`)
      } else if (warning) {
        store.showToast(warning)
      }
      return
    }
    /* Switching off the default moves it on rather than leaving it pointing at
       something that cannot run, and says where it went. */
    if (defaultMethod === id) {
      const replacement = firstDefaultable(methods, id)
      setDefaultMethodId(replacement)
      const r = methods.find((x) => x.id === replacement)
      store.showToast(r ? `Default is now ${r.name}` : 'No default method')
    }
  }

  const setEnabled = (id: string, on: boolean) => {
    /* Display Token cannot be switched on while nobody holds a token: every code
       would be rejected. Its row shows Set up then, not a switch, so this only
       stops a stale control from getting through. */
    if (on && id === DISPLAY_TOKEN_METHOD_ID && assignedCount(store.hardwareTokens) === 0) return
    if (!on) {
      const plan = turnOffPlan(methods, id, defaultMethod, store.policies)
      const m = methods.find((x) => x.id === id)
      if (plan.confirm && m) {
        const replacement = plan.replacement ? methods.find((x) => x.id === plan.replacement) : undefined
        setOff({
          id,
          name: m.name,
          lines: [
            ...(plan.rules > 0 ? [`Used in ${plan.rules} policy ${plan.rules === 1 ? 'rule' : 'rules'}.`] : []),
            ...(plan.wasDefault
              ? [replacement ? `${replacement.name} becomes the default.` : 'No other method can be the default.']
              : []),
          ],
        })
        setOffOpen(true)
        return
      }
    }
    applyEnabled(id, on)
  }

  /* "Set up" from a row on the list opens the integration's own form as the
     slider's first page. Inside a family it opens in the method's own card
     instead (see `CategoryDrawer`). Display Token's setup is the Display tokens
     page rather than a form — see `setupTargetFor` — so its button leaves this
     screen, through the leave guard like any navigation. */
  const openSetup = (m: AuthMethod) => {
    const to = setupTargetFor(m)
    if (to.kind === 'screen') store.go(to.screen)
    else setPanel([to.page])
  }
  const back = () => setPanel((s) => s.slice(0, -1))

  /* Saving marks the method configured, which is what the rest of the screen
     reads to decide between a Set up button and a toggle, and keeps what the
     form was saved with so it reopens on it. Secrets are held, not kept. The
     slider decides where it lands afterwards: back a page, or the card shut. */
  const finishSetup = (m: AuthMethod, fields: ConfigField[]) => {
    const first = !m.configured
    setMethodConfig((prev) => ({ ...prev, [m.id]: storeSecrets(fields) }))
    setMethods((all) => all.map((x) => (x.id === m.id ? { ...x, configured: true } : x)))
    store.showToast(first ? `${m.name} is set up. Turn it on to use it.` : `${m.name} updated`)
  }

  /* What a setup card chose, per method — Microsoft Push's server, so its card
     reopens on it. A code app keeps nothing: the code it showed is checked and
     spent. */
  const finishCard = (m: AuthMethod, server: string) => {
    const card = setupCardFor(m.id)
    if (card?.kind === 'nps') setSetupChoice((prev) => ({ ...prev, [m.id]: server }))
    setMethods((all) => all.map((x) => (x.id === m.id ? { ...x, configured: true } : x)))
    const via = card?.kind === 'nps' ? NPS_SERVERS.find((x) => x.id === server)?.name : undefined
    store.showToast(via ? `${m.name} will send through ${via}` : `${m.name} is set up`)
  }

  /* What this viewer may see at all. A person's catalogue is the tenant's with
     everything blocked removed, and without the primaries: Password, Passkeys
     and Magic link are how a session STARTS, decided by an admin for everybody,
     and this page is about the second step. */
  const reachable = isUser ? methods.filter((m) => m.use !== 'primary' && !methodBlocker(m)) : methods

  /* `gearRows` stood here: the rows the gear variant reached, named under the
     switch that compared it with the chevron. Both are gone (23 Sep 2026). */

  /* --- The person's side ---------------------------------------------------------- */

  /* Display Tokens are assigned by an admin, so holding one is this person's
     enrolment in Display Token. */
  const held = tokensOf(store.hardwareTokens, store.viewerId).length
  const heldFor = (id: string) => (id === DISPLAY_TOKEN_METHOD_ID ? held : 0)
  /** Methods this person has set up (or holds a token for). */
  const configuredIds = configuredMethodIds(reachable, enrolment, heldFor)
  /** Methods this person could switch on now. */
  const readyIds = reachable.filter((m) => readyFor(m.id, enrolment, heldFor(m.id))).map((m) => m.id)

  const activate = (id: string, on: boolean) => {
    /* One active method at a time, and never none once something is set up:
       switching off the active one hands over to another, or stays on. */
    /* A method the person set up takes over before one that needs nothing. */
    const handover = [...readyIds.filter((x) => configuredIds.includes(x)), ...readyIds.filter((x) => !configuredIds.includes(x))]
    const { next, handedTo, kept } = activateIn(enrolment, id, on, handover)
    if (kept) {
      store.showToast('Turn on another method first')
      return
    }
    setEnrolment(next)
    const shown = methods.find((x) => x.id === (on ? id : handedTo))
    if (shown) store.showToast(`${shown.name} is now your active method`)
  }

  /* The person's switches ask first (owner, 21 Oct 2026: "a confirmation for every toggle, so nobody enables or disables a
     method by an accidental click"). The press only opens the question; Turn on or Turn off is what changes the method.
     Nothing to ask where nothing can change: switching off the one method that is left says so at once. */
  const [useAsk, setUseAsk] = useState<{ id: string; on: boolean } | null>(null)
  const askActivate = (id: string, on: boolean) => {
    if (!isUser) return activate(id, on)
    const handover = [...readyIds.filter((x) => configuredIds.includes(x)), ...readyIds.filter((x) => !configuredIds.includes(x))]
    if (activateIn(enrolment, id, on, handover).kept) return store.showToast('Turn on another method first')
    setUseAsk({ id, on })
  }
  const useMethod = useAsk ? methods.find((x) => x.id === useAsk.id) : undefined
  const useLines = (() => {
    if (!useAsk || !useMethod) return [] as string[]
    const handover = [...readyIds.filter((x) => configuredIds.includes(x)), ...readyIds.filter((x) => !configuredIds.includes(x))]
    if (useAsk.on) {
      const now = enrolment.active && enrolment.active !== useAsk.id ? methods.find((x) => x.id === enrolment.active) : undefined
      /* The fact alone (23 Oct 2026, the popups pass: no sentences explaining the UI). It went on to say "You will use
         it to verify it is you when you sign in", which is what an active method is. */
      return [`${useMethod.name} becomes your active method.`, ...(now ? [`${now.name} stops being used.`] : [])]
    }
    const to = methods.find((x) => x.id === activateIn(enrolment, useAsk.id, false, handover).handedTo)
    return [to ? `${to.name} becomes your active method instead.` : `${useMethod.name} is no longer used to verify it is you.`]
  })()

  const saveEnrolment = (id: string, values: Record<string, string>) => {
    const first = !enrolment.configured.includes(id)
    setEnrolment((e) => ({
      ...e,
      configured: e.configured.includes(id) ? e.configured : [...e.configured, id],
      values: { ...e.values, [id]: values },
      /* The first method set up becomes the active one — and so does this one
         when the active method is no longer offered to the person. */
      active: e.active && reachable.some((m) => m.id === e.active) ? e.active : id,
    }))
    const m = methods.find((x) => x.id === id)
    if (m) store.showToast(first ? `${m.name} is set up` : `${m.name} updated`)
  }

  /* The open card's form, held here rather than in the form, so the one leave
     guard can see it: opening another card, closing the panel and leaving the
     page all ask before throwing typed details away. Cancel is the discard. */
  const [openCard, setOpenCard] = useState<string | null>(null)
  const [cardDraft, setCardDraft] = useState<Record<string, string>>({})
  const questions = Number(behaviour[KBA_LIMIT_KEY] ?? 3)
  const grid = gridFor(behaviour)
  const cardIssue = openCard ? enrolIssue(enrolShapeFor(openCard).kind, cardDraft, questions, enrolShapeFor(openCard).setup, grid) : null
  const cardDirty = !!openCard && !sameValues(cardDraft, enrolment.values[openCard] ?? {})

  /* Opening another card, or closing this one from its Edit button, asks first
     when something was typed. Cancel is the one discard that does not ask. */
  const openEnrol = (id: string | null) => {
    if (id === openCard) return
    store.requestLeave(() => {
      setOpenCard(id)
      setCardDraft(id ? (enrolment.values[id] ?? {}) : {})
    })
  }
  /* A row that is one method opens its setup form in the panel; the panel has nothing else to show, so leaving the form
     leaves it (owner, 21 Oct 2026: "remove this, go straight to the list"). */
  const [fromRow, setFromRow] = useState(false)
  const cancelEnrol = () => {
    setOpenCard(null)
    setCardDraft({})
    if (fromRow) {
      setPanel([])
      setFromRow(false)
    }
  }
  const saveCard = (): boolean => {
    if (!openCard || cardIssue) return false
    saveEnrolment(openCard, cardDraft)
    setOpenCard(null)
    setCardDraft({})
    if (fromRow) {
      setPanel([])
      setFromRow(false)
    }
    return true
  }
  const enrol: EnrolBinding = {
    ready: readyIds,
    configured: configuredIds,
    held,
    questions,
    grid,
    openCard,
    onOpenCard: openEnrol,
    onCancelCard: cancelEnrol,
    draft: cardDraft,
    onDraft: (k, v) => setCardDraft((d) => ({ ...d, [k]: v })),
    onSave: () => {
      saveCard()
    },
    onActivate: askActivate,
    active: enrolment.active,
    guard: {
      dirty: cardDirty,
      save: saveCard,
      blocked: cardIssue ? cardIssue.message || 'Fill in every field to save.' : null,
    },
  }

  /* The tenant's general rules for two-step verification, kept for the session (owner, 21 Oct 2026). */
  const [general, setGeneral] = useState<AuthGeneral>(AUTH_GENERAL_SEED)
  const [generalOpen, setGeneralOpen] = useState(false)

  /* The person's own Two-step verification switch (owner, 28 Nov 2026: users may turn it off "if the admin allows it";
     `userTwoStepSwitch`). Drawn only while General settings' "Let users turn off two-step verification" is on; nothing
     new otherwise. Off asks first, on does not. The sign-in engine does not read it (auth-general.ts). */
  const twoStepSwitch = isUser && userSwitchShown(USER_TWO_STEP_SWITCH, store.usersMayTurnOffTwoStep)
  const twoStepOnNow = userTwoStepOn(USER_TWO_STEP_SWITCH, store.usersMayTurnOffTwoStep, store.twoStepOff)
  const [twoStepAsk, setTwoStepAsk] = useState(false)
  const flipTwoStep = (on: boolean) => {
    if (!on) return setTwoStepAsk(true)
    store.setTwoStepOff(false)
    store.showToast('Two-step verification turned on')
  }

  const closePanel = () => {
    setFromRow(false)
    setPanel([])
    setOpenCard(null)
    setCardDraft({})
  }
  /* The tour lights the list, so a drawer over it is shut first. */
  const startTour = () => {
    closePanel()
    setTouring(true)
  }

  return (
    /* Compact on both tabs and for both roles while the width switch says so.
       The family, its settings and a setup form all open in the slider, over
       the page. */
    <div className={`bpage${compactClass(width)} bm8`}>
      <header className="bm8__head">
        <div className="bm8__title" data-tour="methods-head">
          <h1 ref={heading} tabIndex={-1}>
            {isUser ? 'Two-step verification' : 'Authentication methods'}
          </h1>
          <p>{isUser ? 'How you prove it is you.' : 'How people prove who they are.'}</p>
        </div>

        {/* Who must verify, and the rules around it, for the whole tenant (owner, 21 Oct 2026: beside the heading).
            Behind its flag since he asked for it hidden; the General settings tab says the same thing on the page. */}
        {!isUser && VERIFICATION_RULES_DRAWER && (
          <Button variant="secondary" icon={SlidersHorizontal} onClick={() => setGeneralOpen(true)}>
            Verification rules
          </Button>
        )}

        {/* The preview switches, together against the right edge — the same
            slot `PageHead` gives the other library pages. */}
        <div className="bpage__preview">
          {/* The gear/chevron comparison switch stood here. The gear won on
              23 Sep 2026 and is on every row that opens, so there is nothing
              left to compare. */}
          {!SHOWCASE && <WidthSwitch />}
        </div>
      </header>

      {/* The announcement (owner, 7 Oct 2026: "treat it like an announcement … 3 to 4 major bullet points
          of what has been done, and at the right side a tour — no need to add a hide option"). Always there
          for an admin, so the tour is never more than one press away; never started for them. */}
      {!isUser && (
        /* The kit's Note, which this card became (owner, 16 Oct 2026: "use this as a common note component").
           One row that never moves: the title and its line, Read more at the line's end, the tour at the right
           (owner, 7 Oct 2026: "add a read more button, make the button position consistent"). The points open
           under it, in the text's column. */
        <Note
          as="h2"
          className="bm8__news"
          title={NEW_LAYOUT.title}
          more={
            <ul>
              {NEW_LAYOUT.points.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          }
          action={
            <Button variant="secondary" size="sm" icon={Compass} onClick={startTour}>
              Take the tour
            </Button>
          }
        >
          {NEW_LAYOUT.line}
        </Note>
      )}

      {/* Recovery is a tenant policy rather than a personal setting, so a person
          does not get the tab — and a single-tab tab bar is furniture. */}
      {!isUser && (
        <div className="bm8__tabbar" role="tablist" aria-label="Authentication methods">
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              type="button"
              aria-selected={tab === t.id}
              data-tour={`methods-tab-${t.id}`}
              className={`bm8__tab ${tab === t.id ? 'is-on' : ''}`}
              onClick={() => {
                const open = () => {
                  setTab(t.id)
                  closePanel()
                }
                /* General settings' typed values may be waiting for Save (GENERAL_SAVE): another tab unmounts them, so
                   it asks first, as the rail does. Every other tab switch is as it was. */
                if ((proposedSaves || (GENERAL_SAVE && tab === 'general')) && t.id !== tab) store.requestLeave(open)
                else open()
              }}
            >
              <t.icon size={14} strokeWidth={1.9} aria-hidden />
              {t.label}
            </button>
          ))}
        </div>
      )}
      {!isUser && VERIFICATION_RULES_DRAWER && <GeneralSettingsDrawer open={generalOpen} value={general} onClose={() => setGeneralOpen(false)} onSave={setGeneral} />}

      {/* Inside a `bv5` wrapper: recovery.css writes some rules as `.bv5 .bv5__x`. */}
      {tab === 'recovery' && !isUser && (
        <div className="bv5" data-tour="methods-recovery">
          <RecoveryTab methods={methods} />
        </div>
      )}

      {/* The same rows the slide-over holds, inline on the page: a column, so a switch never ends up a page's width
          from the label it belongs to. Each switch saves as it is flicked; with GENERAL_SAVE the two typed values wait
          for the footer's Save (auth-general-settings.tsx). */}
      {tab === 'general' && !isUser && proposed && <ProposedGeneralSettings field={routeField} />}
      {tab === 'password' && !isUser && proposed && <PasswordTab field={routeField} />}
      {tab === 'general' && !isUser && !proposed && (
        <div className="bm8__genpane">
          {GENERAL_SAVE ? <GeneralSettingsTab value={general} onSave={setGeneral} /> : <GeneralSettings value={general} onChange={setGeneral} />}
        </div>
      )}

      {(tab === 'methods' || isUser) && (
        <>
          {/* Nothing can be the default. Said once, above the list, because the
              Default chip it replaces is simply absent. */}
          {!isUser && defaultMethod === null && (
            <Callout tone="notice">No default method. Turn on a method that can be the default.</Callout>
          )}

          {/* At the top of the person's page, above their methods, and only where the admin allows it. */}
          {twoStepSwitch && (
            <div className="bm8__twostep">
              <div className="bm8__gtext">
                <b>Two-step verification</b>
                <span>{twoStepOnNow ? 'A second step after your password.' : 'You sign in with your password only.'}</span>
              </div>
              <Toggle checked={twoStepOnNow} onChange={flipTwoStep} label="Two-step verification" words={USER_WORDS} />
            </div>
          )}

          {(() => {
            const list = (
              <CategoryList
                methods={reachable}
                onOpen={(channel) => setPanel([{ kind: 'family', channel }])}
                onSettings={(channel) => setPanel([{ kind: 'settings', channel }])}
                defaultMethod={defaultMethod}
                use={use}
                onUse={setUse}
                isUser={isUser}
                onToggle={setEnabled}
                onSetup={openSetup}
                onMakeDefault={setDefaultMethodId}
                onCaChains={isUser ? undefined : () => setCaOpen(true)}
                enrolment={enrolment}
                configuredIds={configuredIds}
                readyIds={readyIds}
                onActivate={askActivate}
                onConfigure={(m) => {
                  setPanel([{ kind: 'family', channel: m.channel }])
                  setFromRow(true)
                  openEnrol(m.id)
                }}
              />
            )
            /* While the person has it off, their methods stay in view, dimmed, and are not offered for use: the line
               above says why. Without the switch the list is drawn exactly as before. */
            return twoStepSwitch ? (
              <div className={`bm8__mine${twoStepOnNow ? '' : ' is-paused'}`} inert={!twoStepOnNow}>
                {list}
              </div>
            ) : (
              list
            )
          })()}

          <CategoryDrawer
            pages={panel}
            methods={reachable}
            onBack={back}
            onClose={closePanel}
            onToggle={setEnabled}
            defaultMethod={defaultMethod}
            onMakeDefault={setDefaultMethodId}
            saved={savedConfig}
            onSaveSetup={finishSetup}
            choices={setupChoice}
            onSaveCard={finishCard}
            behaviour={behaviour}
            onBehaviour={(p) => setMfaBehaviour((v) => ({ ...v, ...p }))}
            use={use}
            isUser={isUser}
            enrol={enrol}
          />

          {!isUser && (
            <CaChainDrawer open={caOpen} onClose={() => setCaOpen(false)} by={store.account.name} />
          )}
        </>
      )}

      {/* Both on the kit's Confirm, as the hero card (23 Oct 2026, the popups pass: one confirm language, two buttons,
          red only for the act that takes something away). They were hand-built 440-wide Modals with Turn off in the
          orange brand button. The facts stay the body: what becomes active, the rules that name the method, where the
          default goes. */}
      <Confirm
        open={!!useAsk && !!useMethod}
        onClose={() => setUseAsk(null)}
        tone="warning"
        shape="hero"
        title={useMethod ? (useAsk?.on ? `Use ${useMethod.name}?` : `Turn off ${useMethod.name}?`) : 'Use method'}
        confirmLabel={useAsk?.on ? 'Turn on' : 'Turn off'}
        destructive={!useAsk?.on}
        onConfirm={() => {
          if (useAsk) activate(useAsk.id, useAsk.on)
          setUseAsk(null)
        }}
      >
        {useLines.join(' ')}
      </Confirm>

      <Confirm
        open={offOpen}
        onClose={() => setOffOpen(false)}
        tone="warning"
        shape="hero"
        title={off ? `Turn off ${off.name}?` : 'Turn off method'}
        confirmLabel="Turn off"
        onConfirm={() => {
          if (off && offOpen) applyEnabled(off.id, false)
          setOffOpen(false)
        }}
      >
        {(off?.lines ?? []).join(' ')}
      </Confirm>

      {/* The person turning their own two-step verification off (`userTwoStepSwitch`). Back on needs no question. */}
      {twoStepSwitch && (
        <Confirm
          open={twoStepAsk}
          onClose={() => setTwoStepAsk(false)}
          tone="warning"
          shape="hero"
          title="Turn off two-step verification?"
          confirmLabel="Turn off"
          onConfirm={() => {
            store.setTwoStepOff(true)
            setTwoStepAsk(false)
            store.showToast('Two-step verification turned off')
          }}
        >
          You will sign in with your password only.
        </Confirm>
      )}

      {!isUser && (
        <MethodsTour
          open={touring}
          onClose={() => setTouring(false)}
          onTab={(t) => {
            if (t === tab) return
            setTab(t)
            closePanel()
          }}
          onClear={closePanel}
        />
      )}
    </div>
  )
}

/** Two sets of typed values are the same when every field reads the same, blank or absent alike. */
function sameValues(a: Record<string, string>, b: Record<string, string>): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)])
  for (const k of keys) if ((a[k] ?? '') !== (b[k] ?? '')) return false
  return true
}

/* Everything the person's cards need, in one object: which methods are set up
   and ready, the open form, and the guard the slider registers for it. */
interface EnrolBinding {
  ready: string[]
  configured: string[]
  held: number
  questions: number
  /** Grid Pattern: the grid the admin set, for the person's pattern. */
  grid: GridShape
  active: string | null
  openCard: string | null
  onOpenCard: (id: string | null) => void
  /** Cancel: closes the open form and drops what was typed, without asking. */
  onCancelCard: () => void
  draft: Record<string, string>
  onDraft: (key: string, value: string) => void
  onSave: () => void
  onActivate: (id: string, on: boolean) => void
  guard: { dirty: boolean; save: () => boolean; blocked: string | null }
}

/* --- What a method is for, as a filter -------------------------------------- */

type UseFilter = 'all' | 'primary' | 'second' | 'recovery' | 'resistant'

/* Password first, then the two that replace it. The catalogue's order, stated
   here so it survives a reorder of the array. */
const PRIMARY_ORDER = ['password', 'passkey-primary', 'magic-link']

/* The four the dropdown offers. The words are the page's own — they are the
   headings that used to sit above each block — so somebody who knew the old
   screen finds the same three names doing the same job.

   Names only. Each carried a line of explanation for one revision, and a
   four-item menu where every item is a heading over a paragraph is a menu you
   read rather than pick from: the descriptions were three times the height of
   the choices and pushed the last option off the fold. The names say enough —
   "Primary sign-in methods" is not a term that needs defining to somebody
   already on this screen.

   "Other" is not one of them. It named this group by what it is not, next to
   two options that name themselves by what they are — and every method in it
   is a real, deliberate way to sign in, not a remainder. */
const USES: { id: UseFilter; label: string }[] = [
  { id: 'all', label: 'All methods' },
  { id: 'primary', label: 'Primary sign-in methods' },
  { id: 'second', label: 'Alternate sign-in methods' },
  { id: 'recovery', label: 'Recovery methods' },
  /* In the same menu as the other four, not beside it.

     It was a toggle that ANDed with this list, which could express "primary AND
     phishing-resistant" — a real question, and one this menu can no longer ask.
     Two controls on the bar to ask one thing was the worse trade: the second
     one read as a second filter of the same kind, and nothing on the bar said
     the two multiplied. One list, one answer. */
  { id: 'resistant', label: 'Phishing-resistant' },
]

const matchesUse = (m: AuthMethod, f: UseFilter) =>
  f === 'all'
    ? true
    : f === 'recovery'
      ? Boolean(m.alsoRecovery)
      : f === 'resistant'
        ? isResistant(m)
        : m.use === f

/** Declared above `matchesUse`, which now reads it for the fifth filter. */
const isResistant = (m: AuthMethod) => m.tier === 'Phishing-resistant'


const GROUPS: { id: 'connect' | 'policy' | 'advanced'; label: string }[] = [
  { id: 'connect', label: 'Connection' },
  { id: 'policy', label: 'Policy' },
  { id: 'advanced', label: 'Advanced' },
]

/* --- Setting an integration up ------------------------------------------------------
   The form behind the Set up button, as a page in the slider.

   It was a modal, on the argument that a page for one of eleven categories loses
   the list somebody is working through. The argument was right and the modal
   did not honour it: opening it closed the slider, so the family was lost
   anyway. A page pushed inside the slider keeps both — the list behind the
   scrim, and the family one Back away.

   Required fields decide the primary button, not a validation pass on submit:
   the console's own dialog lets you press Save on an empty form and then tells
   you off, which is a round trip to learn something the button already knew. */

/* The form's working copy. Held by the slider rather than by the form, because
   the Save button that reads it lives in the slider's footer. */
function useSetupDraft(
  method: AuthMethod | null,
  saved: Record<string, ConfigField[]>,
  /* What a setup card chose last time, per method — see `finishCard`. */
  chosen: Record<string, string>,
) {
  const [fields, setFields] = useState<ConfigField[]>([])
  const [seeded, setSeeded] = useState<string | null>(null)
  /* A setup card's input: the code an app showed, or Microsoft Push's server. */
  const [passcode, setPasscode] = useState('')
  const [server, setServer] = useState('')
  /* What the form opened with, so closing it knows whether anything was typed. */
  const [initial, setInitial] = useState<{ fields: ConfigField[]; server: string }>({ fields: [], server: '' })

  /* Re-seed when the page opens on a different method, the same way the other
     forms on this screen do — keyed on the id, because the object identity
     changes on every store write without the subject changing. */
  const subject = method?.id ?? null
  if (subject !== seeded) {
    setSeeded(subject)
    /* What was entered last time beats the schema's defaults — an edit form
       that opens on defaults is not an edit form. */
    /* The method's live state decides whether a never-saved form opens as a
       running integration or a blank one — RSA set up this session is
       configured in the store, not in the static catalogue. */
    const seedFields = subject ? (saved[subject] ?? configFor(subject, method?.configured)?.fields ?? []) : []
    const seedServer = subject ? chosen[subject] ?? '' : ''
    setFields(seedFields)
    setPasscode('')
    setServer(seedServer)
    setInitial({ fields: seedFields, server: seedServer })
  }

  const dirty =
    !!subject && (passcode !== '' || server !== initial.server || JSON.stringify(fields) !== JSON.stringify(initial.fields))

  return {
    dirty,
    fields,
    setFields,
    missing: missingFields(fields),
    invalid: invalidFields(fields),
    cfg: method ? configFor(method.id, method.configured) : null,
    passcode,
    setPasscode,
    server,
    setServer,
  }
}

type SetupDraft = ReturnType<typeof useSetupDraft>

function SetupForm({ draft }: { draft: SetupDraft }) {
  const { cfg, fields, setFields } = draft
  if (!cfg) return null

  return (
    <div className="bm8__setup">
      {/* What has to be true elsewhere before any of this can be filled in.

          RSA is the only integration that ships these, and it needs them:
          half its fields are values you can only read off the RSA Security
          Console, so without the list this is a form you cannot complete
          and cannot tell why. First, and open by default — a checklist
          behind a disclosure is a checklist nobody reads. */}
      {cfg.prereqs && cfg.prereqs.length > 0 && (
        /* The kit's Note, static (owner, 16 Oct 2026: every note is the one note). */
        <Note title="Before you begin" className="bm8__prereqs">
          <ol>
            {cfg.prereqs.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
        </Note>
      )}

      {/* One straight form, top to bottom. Grouped under plain headings when
          the integration says so, flat when it does not.

          The groups were bordered panels that each collapsed, with a tinted
          header, a blurb and a count pill — Advanced shut by default. On the
          owner's word (15 Sep 2026) that was too boxy: every field shows, the
          headings are just words, and the head's "N required fields left" is
          the one place outstanding work is counted. */}
      {GROUPS.filter((g) => fields.some((f) => (f.group ?? 'connect') === g.id)).length > 1 ? (
        GROUPS.map((g) => {
          const own = fields.filter((f) => (f.group ?? 'connect') === g.id)
          if (own.length === 0) return null
          return (
            <section key={g.id} className="bm8__setupgroup" aria-labelledby={`bm8-setup-${g.id}`}>
              <h3 id={`bm8-setup-${g.id}`} className="bm8__setuphead">
                {g.label}
              </h3>
              <ConfigFields fields={own} onChange={(id, value) => setFields((f) => setField(f, id, value))} />
            </section>
          )
        })
      ) : (
        <ConfigFields
          fields={fields}
          onChange={(id, value) => setFields((f) => setField(f, id, value))}
        />
      )}
    </div>
  )
}

/* --- The category list -------------------------------------------------------- */

function CategoryList({
  methods,
  onOpen,
  defaultMethod,
  use,
  onUse,
  isUser,
  onToggle,
  onSetup,
  onSettings,
  onMakeDefault,
  onCaChains,
  enrolment,
  configuredIds,
  readyIds,
  onActivate,
  onConfigure,
}: {
  methods: AuthMethod[]
  onOpen: (channel: string) => void
  defaultMethod: string | null
  use: UseFilter
  onUse: (u: UseFilter) => void
  isUser: boolean
  onToggle: (id: string, on: boolean) => void
  onSetup: (m: AuthMethod) => void
  /** A family of one's settings, opened straight from its row. */
  onSettings: (channel: string) => void
  onMakeDefault: (id: string) => void
  /** CAC Card's CA chains. The admin's list only. */
  onCaChains?: () => void
  enrolment: UserEnrolment
  /** The person's set-up methods, for the Configured pill on their rows. */
  configuredIds: string[]
  /** The person's side, a family of one: what its row needs to be set up and switched on from the row itself. */
  readyIds: string[]
  onActivate: (id: string, on: boolean) => void
  onConfigure: (m: AuthMethod) => void
}) {
  const [q, setQ] = useState('')
  const needle = q.trim().toLowerCase()

  const rows = useMemo(() => {
    return FAMILIES.map((f) => {
      /* Narrowed by the filter before anything is counted, so a row's numbers
         describe what opening it will actually show. */
      const inside = methods.filter((m) => m.use === 'second' && m.channel === f.channel && matchesUse(m, use))
      const live = inside.filter((m) => !methodBlocker(m))
      /* Transactions are bought as a pool and a family can spend from one pool
         through several methods, so the balance is counted once per pool. */
      const pools = new Map<string, number>()
      for (const m of inside) if (m.balance) pools.set(m.balance.label, m.balance.remaining)
      /* A person's rows all open: what sits in their panel is an enrolment form. */
      const shape: FamilyRow = isUser ? { opens: true } : familyRow(f.channel, inside)
      return {
        f,
        shape,
        inside,
        total: inside.length,
        live: live.length,
        txns: pools.size ? [...pools.values()].reduce((a, b) => a + b, 0) : null,
        /* Each pool by its name, for a chip that says which one ran out (`poolChip`). */
        pools: [...pools.entries()].map(([label, remaining]) => ({ label, remaining })),
      }
    })
      /* A family the filter has emptied is a family this filter does not reach. */
      .filter((r) => r.total > 0)
      .filter(
        (r) =>
          !needle ||
          r.f.channel.toLowerCase().includes(needle) ||
          /* Searching for a method finds the family holding it — among the
             methods the filter left, so a hidden method cannot bring its row back. */
          r.inside.some((m) => m.name.toLowerCase().includes(needle)),
      )
  }, [methods, needle, use, isUser])

  /* Recovery is a tenant policy, the primaries are not in a person's catalogue,
     and every method a person sees is a second factor — so none of those three
     is offered as a filter over their own methods. */
  const offered = USES.filter((u) => !(isUser && (u.id === 'recovery' || u.id === 'primary' || u.id === 'second')))
  const current = offered.find((u) => u.id === use) ?? offered[0]

  /* The primaries answer to the same search and the same filter as the families,
     and sit first: a session starts with one of these. A person has none. */
  const primaries = isUser
    ? []
    : methods
        .filter((m) => m.use === 'primary' && matchesUse(m, use))
        .filter((m) => !needle || m.name.toLowerCase().includes(needle) || (!SEARCH_BY_NAME && m.description.toLowerCase().includes(needle)))
        .sort((a, b) => PRIMARY_ORDER.indexOf(a.id) - PRIMARY_ORDER.indexOf(b.id))

  type Item = { kind: 'primary'; m: AuthMethod } | { kind: 'family'; row: (typeof rows)[number] }
  const items: Item[] = [
    ...primaries.map((m) => ({ kind: 'primary' as const, m })),
    ...rows.map((row) => ({ kind: 'family' as const, row })),
  ]
  /* The mark track holds the widest mark the list actually draws: a gear is a
     40px button, a chevron a 17px glyph. Read off the rows rather than fixed,
     so a list of nothing but chevrons — a person's own methods, or a filter
     that leaves only families — keeps the narrow track it had. */
  const anyGear = items.some((it) => it.kind === 'family' && (marksGear(it.row.shape) || !!caChainsRow(it.row.shape, onCaChains)))
  /* The whole list, not paged. Zones, device and risk profiles page theirs;
     the methods are one catalogue of about fifteen, and the owner wants it read
     top to bottom on one scroll. */

  /* Nothing a person can use at all: not a search that missed, an empty page. */
  if (isUser && methods.length === 0) {
    return (
      <EmptyState icon={ShieldCheck} title="No methods available" blurb="Your admin hasn't turned any on." />
    )
  }

  return (
    <>
      {/* The one method that runs, stated before the catalogue rather than
          found inside it. Only on the person's side. */}
      {isUser && <ActiveMethod methods={methods} enrolment={enrolment} anySetUp={configuredIds.length > 0} />}

      <div className="bm8__bar">
        <SearchBox value={q} onChange={setQ} placeholder="Search methods" label="Search methods" />

        {/* The kit's own menu, anchored to the trigger's right edge so it does
            not run off the page. No count on the trigger: the list says how
            many it holds. The admin's list only (owner, 8 Oct 2026: "remove the filter from the user side"):
            a person's methods are all second factors, so there is nothing to filter. */}
        {!isUser && (
          <MenuButton
            size="sm"
            align="end"
            label={current.label}
            items={offered.map((u) => ({
              id: u.id,
              label: u.label,
              icon: u.id === use ? Check : undefined,
            }))}
            onSelect={(id) => onUse(id as UseFilter)}
          />
        )}
      </div>

      {items.length === 0 ? (
        <NoMatches
          noun="methods"
          query={q}
          filtered={use !== 'all'}
          onClear={() => {
            setQ('')
            onUse('all')
          }}
        />
      ) : (
        <>
          {/* `is-gear` on the LIST, not on the rows it changes: the end of every
              row reserves one width so the figures beside them read as a column. */}
          <ul
            aria-label={isUser ? 'Your methods' : 'Methods'}
            className={`bm8__list bm8__list--oneline ${isUser ? 'is-person' : ''} ${anyGear ? 'is-gear' : ''}`}
          >
            {items.map((item) =>
              item.kind === 'primary' ? (
                <MethodCard
                  key={item.m.id}
                  as="li"
                  m={item.m}
                  onToggle={onToggle}
                  isDefault={defaultMethod === item.m.id}
                  onSetup={onSetup}
                  onMakeDefault={onMakeDefault}
                  reserveMark
                />
              ) : (
                <FamilyListRow
                  key={item.row.f.channel}
                  row={item.row}
                  isUser={isUser}
                  defaultMethod={defaultMethod}
                  activeId={isUser ? enrolment.active : null}
                  userEnabled={isUser ? item.row.inside.filter((m) => readyIds.includes(m.id)).length : undefined}
                  me={
                    isUser && item.row.inside.length === 1
                      ? {
                          m: item.row.inside[0],
                          ready: readyIds.includes(item.row.inside[0].id),
                          active: enrolment.active === item.row.inside[0].id,
                          configured: configuredIds.includes(item.row.inside[0].id),
                          onActivate,
                          onConfigure,
                        }
                      : undefined
                  }
                  onOpen={onOpen}
                  onSettings={onSettings}
                  onToggle={onToggle}
                  onSetup={onSetup}
                  onMakeDefault={onMakeDefault}
                  onCaChains={onCaChains}
                />
              ),
            )}
          </ul>
        </>
      )}
    </>
  )
}

/* The end of a row on the list: its control, then its mark — the chevron into
   a page, or the gear variant's button.

   BOTH slots are always drawn, empty where a row has neither, so every switch
   down the list stands in one column and the figures beside them stay in
   theirs (owner, 18 Sep 2026: "move all the toggles into one row, leaving
   empty space if needed… the cards should be aligned"). Before this, a row
   with no chevron put its switch against the edge and a row with one pushed it
   33px in, which is what made the column look broken.

   The CONTROL takes the row's right edge and the mark sits just inside it —
   the figure, then the gear, then the switch (owner, 18 Sep 2026: "first the
   numbers, then the gear icons wherever needed, and move the toggle and
   configuration button all the way up to the end"). The thing you DO to a row
   is the thing at its end, on every row and in both variants.

   A row with nothing to do — a family that only opens — swaps the two, so its
   chevron lands on that same edge instead of leaving a 92px hole where the
   switches are. The slots keep their widths either way, so the figures beside
   them never move. That hole is what "this view feels broken" was.

   `wide` was for a control that carried an action beside its switch — CAC
   Card's Upload CA chain (21 Sep 2026), whose track grew to hold the button so
   the row's text gave way instead of running under it. Gone on 30 Sep 2026:
   the chains are the row's own page now (see `caChainsRow`), so the row opens
   them and its gear sits in the mark slot like every other gear. */
function RowEnd({ control, mark }: { control?: ReactNode; mark?: ReactNode }) {
  const ctl = <span className="bm8__rowctl">{control}</span>
  const end = <span className="bm8__rowmark">{mark}</span>
  return (
    <span className="bm8__rowend">
      {control ? (
        <>
          {end}
          {ctl}
        </>
      ) : (
        <>
          {ctl}
          {end}
        </>
      )}
    </span>
  )
}

/* Which mark a row that opens wears.

   The owner drew the line on 23 Sep 2026: "only use a gear where we only have
   one page — if you have multiple pages use the chevron… SMS and Email have
   multiple settings with tabs, for that the chevron is fine; only change the
   gear for one page, like RSA or CAC Card".

   A family with methods inside opens a panel you CHOOSE in: its methods on one
   tab and the shared settings on another. That is what a chevron has always
   promised on this list, and it keeps it.

   A family of one has nothing to choose. Its row opens straight onto a single
   page — the family's settings, or RSA's configuration form — and that is the
   gear: the same glyph the Settings tab wears, and the one every console in
   this category puts on a row that leads to one screen of settings.

   Read off `rowTarget`, so the two stay in step with where the row goes rather
   than being listed by hand. */
const marksGear = (shape: FamilyRow): boolean => {
  const t = rowTarget(shape)
  return !!t && t.kind !== 'family'
}

/* CAC Card's row opens its CA chains (owner, 30 Sep 2026: "this upload can be
   multiple … add a list view of all uploaded files"). One page — the list, with
   Add CA chain pushed over it — so the whole row opens it and it wears the
   gear, the way RSA's row opens its configuration. It was a gear button beside
   the switch that opened a single-upload form. Only where the row goes nowhere
   else, and only on the admin's list, which is the one that passes `open`. */
const caChainsRow = (shape: FamilyRow, open: (() => void) | undefined): (() => void) | undefined =>
  !shape.opens && takesCaChain(shape.method) && !rowTarget(shape) ? open : undefined

/* How many chains the tenant has, on CAC Card's name beside its heading, as
   every other row's chip sits (owner, 1 Oct 2026: "move the chip beside the
   heading as the others have"): the one place this list says it. The slider
   lists them and does not count them again. Grey like a family at zero, and
   amber whenever no chain is in force — none at all, or every one expired or
   still waiting for support: no card can be checked until one is. */
function CaChainCount() {
  const [chains] = useCaChains()
  const now = new Date()
  const none = !chains.some((c) => chainStatus(c, now) === 'enabled')
  return (
    <Badge tone={none ? 'notice' : 'neutral'} className="bm8__state bm8__cacount">
      {chainsSaid(chains.length)}
    </Badge>
  )
}

/* One family on the list. A family of one is named for its method and carries
   its controls; a family with variants opens the slider. */
function FamilyListRow({
  row,
  isUser,
  defaultMethod,
  activeId = null,
  userEnabled,
  me,
  onOpen,
  onSettings,
  onToggle,
  onSetup,
  onMakeDefault,
  onCaChains,
}: {
  row: { f: Family; shape: FamilyRow; inside: AuthMethod[]; live: number; txns: number | null; pools: { label: string; remaining: number }[] }
  isUser: boolean
  defaultMethod: string | null
  /** The person has set up a method in this family. */
  /** The person's side: the method that runs, so its row can say so. */
  activeId?: string | null
  /** The person's side: how many methods in a family they can use now (set up, or needing nothing). */
  userEnabled?: number
  /** The person's side, a family of one: its method and what the row needs to set it up and switch it on, as the card inside would. */
  me?: { m: AuthMethod; ready: boolean; active: boolean; configured: boolean; onActivate: (id: string, on: boolean) => void; onConfigure: (m: AuthMethod) => void }
  onOpen: (channel: string) => void
  onSettings: (channel: string) => void
  onToggle: (id: string, on: boolean) => void
  onSetup: (m: AuthMethod) => void
  onMakeDefault: (id: string) => void
  onCaChains?: () => void
}) {
  const { f, shape, inside, live, txns, pools } = row
  /* A person's family of one whose pool is empty: said quietly under the line, in their words (`cantSendNote`). */
  const cantSend = SHEET_FIXES && me ? cantSendNote(me.m) : null
  /* A family of one is named for its method — "CAC Card", not "Smart Cards" —
     because that is the thing the switch on the row turns on. */
  const single = shape.opens ? null : shape.method
  /* Tenant facts are the admin's. A person's row says only whether they have
     set something up here. */
  const holdsDefault =
    !isUser && (single ? defaultMethod === single.id : defaultMethod !== null && inside.some((m) => m.id === defaultMethod))
  /* A family of one, to a person: named for its method, with its own controls on the row, as the admin's are (owner,
     7 Oct 2026: "if it has only one, show it outside directly") — no panel to open for one card. */
  const solo = me?.m ?? null
  /* Email, SMS and call send to the profile: the row says what is on file, and only switches on. */
  const profileFields = solo ? profileFieldsFor(solo.id) : null
  const title = single ? single.name : solo ? solo.name : f.channel
  const target = rowTarget(shape)
  const caChains = caChainsRow(shape, onCaChains)
  const open =
    caChains ??
    (solo || !target
      ? null
      : target.kind === 'family'
        ? () => onOpen(f.channel)
        : target.kind === 'settings'
          ? () => onSettings(f.channel)
          : () => onSetup(target.method))
  const mine = (() => {
    if (!me) return undefined
    const shape = enrolShapeFor(me.m.id)
    const setUp = shape.kind !== 'none' && shape.kind !== 'assigned' && !profileFields
    return (
      <div className="bm8__ctlrow">
        {profileFields && !me.ready ? (
          <span className="bmu__hint">Not on your profile</span>
        ) : me.ready ? (
          <>
            {setUp && <IconButton icon={Settings} size="sm" tone="ghost" label={`Edit ${me.m.name}`} onClick={() => me.onConfigure(me.m)} />}
            <Toggle checked={me.active} onChange={(on) => me.onActivate(me.m.id, on)} label={`Use ${me.m.name}`} words={USER_WORDS} />
          </>
        ) : shape.kind === 'assigned' ? (
          <span className="bmu__hint">{shape.note}</span>
        ) : (
          <Button variant="link" size="sm" onClick={() => me.onConfigure(me.m)}>
            Configure
            <span className="u-sr-only"> {me.m.name}</span>
          </Button>
        )}
      </div>
    )
  })()
  const ctl = mine ?? (single ? (
    <MethodControls
      compact
      m={single}
      isDefault={defaultMethod === single.id}
      onToggle={onToggle}
      onSetup={onSetup}
      onMakeDefault={open ? undefined : onMakeDefault}
    />
  ) : undefined)

  return (
    <li
      className={`bm8__card bm8__card--family ${open ? 'is-link' : ''} ${live === 0 ? 'is-off' : ''}`}
      data-channel={f.channel}
      /* What moved (tour/methods-tour.ts) lights rows by this: the method's id on a family of one, else the channel. */
      data-tour={`methods-row-${single ? single.id : f.channel.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
    >
      <span className="bm8__tile is-brand" aria-hidden>
        <f.icon size={19} strokeWidth={1.7} />
      </span>

      <span className="bm8__info">
        <span className="bm8__name">
          {/* The row's one link, stretched over the whole row by its `::after`,
              so the row opens from anywhere while the switch at its end stays a
              control of its own. */}
          {open ? (
            <button type="button" className="bm8__open" aria-haspopup="dialog" onClick={open}>
              {title}
            </button>
          ) : (
            title
          )}
          {/* The name, its tip, then whatever else the row wears (owner, 22 Sep
              2026: "heading, info, and then whatever else — don't push the
              info icon"). The tip belongs to the name, so it stays against it
              however many chips follow.

              What the family holds is the line under the name; the tip carries
              the whole story, because the line is clipped rather than wrapped
              on a row whose balance chip takes the width.

              A family of one shows that method's summary, falling back to its
              description — so where it HAS no summary the line below already is
              the description, and an ungated tip repeated it word for word.
              Gated the way MethodCard gates its own. */}
          {((single ?? solo) ? !!(single ?? solo)!.summary : true) && (
            <TipDot text={(single ?? solo) ? (single ?? solo)!.description : `${f.blurb} ${f.detail}`} label={`About ${title}`} />
          )}
          {/* The family's own name rode here on a row named for its one method
              — "OTP over Phone Call · Call Verification" (owner, 23 Sep 2026:
              "remove this tag, not needed"). The row is named for the thing
              the switch turns on, and the family adds nothing to that. */}
          {f.isNew && <i className="bm8__new">New</i>}
          {holdsDefault && (
            <i className="bm8__defchip" data-tour="methods-default">
              <Star size={10} strokeWidth={2.4} aria-hidden />
              Default
            </i>
          )}
          {/* How much of a family is on, on the rows that only open (owner,
              22 Sep 2026: "it's hard to say how many or which methods are
              enabled here — maybe a chip is enough"). A row with a switch says
              it with the switch; a row that opens a drawer said nothing until
              you went in. On the name, after Default, and grey (owner, same
              day: "move this beside the heading, and use grey instead of
              green", then on 23 Sep: "green when some are on, grey at zero").
              Counted after the Use
              filter, like the row's other numbers, so it describes what
              opening the row will show.

              Always the count, zero included: "Disabled" on the name read as
              the whole family being switched off (owner, 22 Sep 2026: "it
              looks like the whole SMS is disabled — remove or rename").
              "0 of 3 enabled" says what is true — the methods inside are
              off — in the same words as every other row. */}
          {!isUser && !single && live > 0 && (
            /* Green while something inside is on, grey at zero (owner, 23 Sep
               2026): the colour then marks the rows that are actually doing
               something, and a family with nothing on stays quiet. */
            <Badge tone={live > 0 ? 'positive' : 'neutral'} className="bm8__state">
              {`${live} of ${inside.length} enabled`}
            </Badge>
          )}
          {/* The same chip on the person's side, on a family with several to choose from (owner, 21 Oct 2026). */}
          {/* Grey, and not said at zero (owner, 21 Oct 2026: no "0 of 3" on either side). */}
          {isUser && !single && !me && userEnabled !== undefined && userEnabled > 0 && inside.length > 1 && (
            <Badge tone="info" className="bm8__state">
              {`${userEnabled} of ${inside.length} configured`}
            </Badge>
          )}
          {caChains && <CaChainCount />}
          {/* A person's family of one they have set up, as its card in a panel says it (the testers' sheet). */}
          {SHEET_FIXES && me?.configured && <Badge tone="info">Configured</Badge>}
          {/* Beside the name, as the chips are (owner, 7 Oct 2026). */}
          {/* The person's side has no switches to count: one method runs, so the one chip marks the row that holds it. */}
          {isUser && activeId !== null && inside.some((m) => m.id === activeId) && (
            <Badge tone="positive">Active</Badge>
          )}
        </span>
        <span className="bm8__blurb">
          {profileFields
            ? profileFields.map((k) => PROFILE[k] || `No ${PROFILE_LABEL[k].toLowerCase()}`).join(' · ')
            : (single ?? solo) ? ((single ?? solo)!.summary ?? (single ?? solo)!.description) : f.blurb}
        </span>
        {cantSend && <span className="bmu__cantsend">{cantSend}</span>}
        {/* A person's family of one: its method's live links, as on the cards in a family's panel. */}
        {isUser && me && <MethodLinks m={me.m} />}
        {/* An admin's family of one: its method's links on the row (rollout `methodLinksAdmin`). */}
        {!isUser && (single ?? solo) && <MethodLinks m={(single ?? solo)!} side="admin" />}
      </span>

      <span className="bm8__right">
        {!isUser && txns !== null && (
          <span className={`bm8__txn ${txns === 0 ? 'is-empty' : txns <= 50 ? 'is-low' : ''}`}>
            {/* Named for its pool with the testers' sheet: "No SMS transactions left", not "No transactions left". */}
            {SHEET_FIXES ? poolChip(pools) : txns === 0 ? 'No transactions left' : `${txns.toLocaleString()} left`}
          </span>
        )}
        {/* No enrolment figure (owner, 18 Sep 2026: "remove enrolment
            numbers"). It was the loudest thing on every row — 20px semibold,
            eleven of them down a column — and it answered a question this page
            does not ask: the list is for turning methods on and off, and how
            many people have already enrolled in one changes nothing about
            whether it should be available. A row that nobody had enrolled in
            spent the same width on a dash. The figures live on each method in
            `methods.ts` and can come back wherever they are actually the
            question. See the "numbers once" rule. */}
        {/* Both slots, always — see `RowEnd`. */}
        <RowEnd
          control={ctl}
          mark={
            !open ? undefined : caChains || marksGear(shape) ? (
              <span className="bm8__rowgear">
                {/* A cog on the rows that open ONE page — see `marksGear`. It
                    replaced sliders on 18 Sep ("use gear icon") on the rows
                    that open a settings page, and the Settings tab it lands on
                    wears the same glyph, so the row and its destination agree.
                    A button, not a decoration: it takes focus and says its own
                    name, over the link the row stretches across itself. */}
                <IconButton icon={Settings} label={caChains ? 'CA chains' : `${title} settings`} tone="ghost" onClick={open} />
              </span>
            ) : (
              /* A panel with a choice in it. Aria-hidden and unfocusable: the
                 name beside it is already the link, and the chevron only says
                 which way it goes. */
              <span className="bm8__rowchev" aria-hidden>
                <ChevronRight size={17} strokeWidth={2} />
              </span>
            )
          }
        />
      </span>
    </li>
  )
}

/* Where a setting lived in the old console, quiet beside its label (tour/methods-tour.ts `SETTING_WAS`). */
const wasIn = (s: MfaSetting): ReactNode => {
  if (NO_WAS) return undefined
  const said = s.source ? SETTING_WAS[s.source] : undefined
  return said ? <span className="bm8__was">{said}</span> : undefined
}

/* --- The slide-over ------------------------------------------------------------ */

/* The standard ease, as the tuple motion wants it. */
const PAGE_EASE: [number, number, number, number] = [0.2, 0, 0, 1]

/* The category, as a slide-over: its methods on one pane, and — for the five
   families that have any — the settings the MFA sheet says belong to them.

   One panel with pages rather than a surface per job (see `PanelPage`). A
   family of one opens straight onto its settings or its setup page, because
   its row already carries everything a Methods pane would have shown.

   Inside a family, a method's setup opens in its own card (owner, 17 Sep
   2026: "open the setup inside each card"). It was a page pushed over the
   family, which hid the other methods while one was being set up. One card
   open at a time; the card holds Cancel and Save, and the slider's Done and
   close still ask before typed setup is lost. */
function CategoryDrawer({
  pages,
  methods,
  onBack,
  onClose,
  onToggle,
  defaultMethod,
  onMakeDefault,
  saved,
  onSaveSetup,
  choices,
  onSaveCard,
  behaviour,
  onBehaviour,
  use,
  isUser,
  enrol,
}: {
  pages: PanelPage[]
  methods: AuthMethod[]
  onBack: () => void
  onClose: () => void
  onToggle: (id: string, on: boolean) => void
  defaultMethod: string | null
  onMakeDefault: (id: string) => void
  /** What each method's setup was last saved with, per id. */
  saved: Record<string, ConfigField[]>
  onSaveSetup: (m: AuthMethod, fields: ConfigField[]) => void
  /** What each method's setup card chose last time — Microsoft Push's server. */
  choices: Record<string, string>
  onSaveCard: (m: AuthMethod, server: string) => void
  behaviour: MfaValues
  onBehaviour: (p: MfaValues) => void
  /* The same filter the cards were counted under. A panel that opens showing
     more than the card said it held is a card that lied. */
  use: UseFilter
  isUser: boolean
  /** The person's cards: what is set up, the open form and its guard. */
  enrol: EnrolBinding
}) {
  const reduce = useReducedMotion()
  const { go } = useBrand()
  const top = pages.length > 0 ? pages[pages.length - 1] : null
  const under = pages.length > 1 ? pages[pages.length - 2] : null
  const key = top ? pageKey(top) : 'closed'

  /* The method whose setup is open in its card on a family page. Shut whenever
     the page changes, so a card never reopens by itself. */
  const [inCard, setInCard] = useState<string | null>(null)
  const [inCardFor, setInCardFor] = useState(key)
  if (key !== inCardFor) {
    setInCardFor(key)
    setInCard(null)
  }

  /* The setup being edited, whichever way it is shown: as the top page, or in
     a card. The draft and the leave guard read this one. */
  const pageSetup = top?.kind === 'setup' ? (methods.find((m) => m.id === top.methodId) ?? null) : null
  const cardSetup = !pageSetup && inCard ? (methods.find((m) => m.id === inCard) ?? null) : null
  const setupOf = pageSetup ?? cardSetup
  /* Setup belongs to a family too — it is what the head names when there is no
     Back to name it. A primary has no family, and gets no line. */
  const channel = top === null ? null : top.kind === 'setup' ? (pageSetup?.channel ?? null) : top.channel
  const family = channel ? (FAMILIES.find((f) => f.channel === channel) ?? null) : null
  const backTo = backLabel(under)

  /* An authenticator app's one-card setup, where it has one — see setup-guide.ts. */
  const card = setupOf ? setupCardFor(setupOf.id) : null
  const draft = useSetupDraft(setupOf, saved, choices)

  const [pane, setPane] = useState<'methods' | 'settings'>('methods')
  /* A panel opens on Methods. Keyed on the page at the bottom of the stack, not
     the top, so coming Back from a setup lands on the pane it was pressed from. */
  const root = pages.length > 0 ? pageKey(pages[0]) : null
  const [paneFor, setPaneFor] = useState(root)
  if (root !== paneFor) {
    setPaneFor(root)
    setPane('methods')
  }

  /* Deeper pages arrive from the right and Back arrives from the left, so the
     content moves the way the stack does. */
  const depth = pages.length
  const [lastDepth, setLastDepth] = useState(depth)
  const [dir, setDir] = useState(1)
  if (depth !== lastDepth) {
    setLastDepth(depth)
    setDir(depth > lastDepth ? 1 : -1)
  }

  /* Each page starts at its top, and focus follows the page. The button that
     pushed it has just unmounted, and focus left on a detached node falls to
     <body> — outside the panel, where Tab walks the console behind the scrim.

     Not on opening. The dialog moves focus in itself and remembers what to hand
     it back to on close, and focusing the panel first would overwrite that with
     the panel. */
  const pageRef = useRef<HTMLDivElement>(null)
  const lastKey = useRef(key)
  useLayoutEffect(() => {
    const was = lastKey.current
    lastKey.current = key
    const el = pageRef.current
    if (!el || was === key || key === 'closed') return
    el.closest('.bx-drawer__body')?.scrollTo({ top: 0 })
    if (was !== 'closed') el.closest<HTMLElement>('.bx-drawer')?.focus({ preventScroll: true })
  }, [key])

  const inside = family
    ? methods.filter((m) => m.channel === family.channel && matchesUse(m, use))
    : []
  /* A person's family of one, its form open: the slider is that method's own page — its fields, and Cancel and Save in
     the footer — not a card of it in a list (owner, 7 Oct 2026: "the whole slider is our security question part"). */
  const soloOpen = isUser && inside.length === 1 && enrol.openCard === inside[0].id
  const soloIssue = soloOpen ? enrolIssue(enrolShapeFor(inside[0].id).kind, enrol.draft, enrol.questions, enrolShapeFor(inside[0].id).setup, enrol.grid) : null
  /* Every second factor in the family, whatever the filter shows: a family
     setting reaches all of them, so the note has to name all of them. */
  const wholeFamily = family ? methods.filter((m) => m.channel === family.channel && m.use === 'second') : []
  /* A family of one is headed by its method, the way its row is named — on the
     admin's list. A person's row keeps the family's name, so their panel does
     too, and its "On" would be the tenant's state above the person's own switch. */
  const single = !isUser && inside.length === 1 ? inside[0] : null

  /* Settings from the MFA sheet. Two scopes: some belong to the whole family —
     an OTP length is a property of SMS, not of any one SMS method — and a few
     belong to a single method. */
  /* The tenant's configuration — retry limits, token length, which gateway.
     None of it is a person's to change, so their panel has no Settings pane at
     all rather than a greyed one. */
  const famSettings = family && !isUser ? familySettingsFor(family.channel) : []
  const ownSettings = inside
    .map((m) => ({ m, settings: methodSettingsFor(m.id) }))
    .filter((x) => x.settings.length > 0)

  /* "Where ever needed" — only five of the eleven families have anything to
     configure. A Settings tab on the other six would be a tab onto an empty
     page, which is worse than no tab: it implies the configuration exists and
     you failed to find it. */
  /* The person has no settings to change here (owner, 21 Oct 2026): those are the admin's. */
  const hasSettings = !isUser && (famSettings.length > 0 || ownSettings.length > 0)

  /* A settings row that is a way through to another screen: token assignment
     opens the Display tokens page on its Assignments tab. Through `go`, so the
     leave guard below still gets its say. */
  const openLink = (settingId: string) => {
    const to = LINK_SCREENS[settingId]
    if (to) go(to)
  }

  const slide = {
    initial: { opacity: 0, x: reduce ? 0 : 24 * dir },
    animate: { opacity: 1, x: 0 },
    transition: { duration: reduce ? 0 : 0.2, ease: PAGE_EASE },
  }
  /* A card has no required fields; what its Save needs is `setupReady`. */
  const missing = card ? 0 : draft.missing.length
  const invalid = card ? 0 : draft.invalid.length
  /* A configured integration saved again unchanged is not an update. */
  const unchanged = !!setupOf?.configured && !draft.dirty
  const canSaveSetup = !!setupOf && !unchanged && (card ? setupReady(card, draft) : missing === 0 && invalid === 0)

  /* Save, then land: a setup page steps back to what it was pushed over; a card
     shuts. */
  const saveSetup = () => {
    if (!setupOf) return
    if (card) onSaveCard(setupOf, draft.server)
    else onSaveSetup(setupOf, draft.fields)
    if (cardSetup) setInCard(null)
    else onBack()
  }

  /* Typed setup is not thrown away by Esc, a click outside, Back or opening
     another card — the shared leave dialog asks first. Cancel stays an explicit
     discard. Saving from the dialog already steps back a page (see saveSetup),
     so a Back that was waiting on it must not step back a second time. */
  const savedFromLeave = useRef(false)

  const confirmLeave = useLeaveGuard({
    /* The person's open enrolment form reports through this guard too: the
       store holds one guard, and the cards live in this panel. */
    dirty: setupOf ? draft.dirty : enrol.guard.dirty,
    save: () => {
      if (!setupOf) return enrol.guard.save()
      if (!canSaveSetup) return false
      savedFromLeave.current = true
      saveSetup()
      return true
    },
    blocked: !setupOf
      ? enrol.guard.blocked
      : canSaveSetup
        ? null
        : card
          ? 'Finish the setup to save.'
          : missing > 0
            ? `Fill in ${missing} required ${missing === 1 ? 'field' : 'fields'} to save.`
            : invalid > 0
              ? 'Fix the highlighted field to save.'
              : null,
  })
  const leaveThen = (run: () => void, stepsBack: boolean) =>
    confirmLeave(() => {
      const alreadyBack = stepsBack && savedFromLeave.current
      savedFromLeave.current = false
      if (!alreadyBack) run()
    })

  /* A card's Set up, Configure or Edit. Display Token's setup is another screen,
     reached through `go` so the guard has its say; every other method's opens
     in its card, shutting the one that was open. */
  const openInCard = (m: AuthMethod) => {
    const to = setupTargetFor(m)
    if (to.kind === 'screen') go(to.screen)
    else if (m.id !== inCard) leaveThen(() => setInCard(m.id), false)
  }
  const setupStatus =
    missing > 0
      ? `${missing} required ${missing === 1 ? 'field' : 'fields'} left`
      : invalid > 0
        ? `${invalid} ${invalid === 1 ? 'field' : 'fields'} to fix`
        : null

  return (
    <Drawer
      open={top !== null}
      onClose={() => leaveThen(onClose, false)}
      /* 560, the console's slider width (Device profiles' drawers are the
         same). It was 680, sized for the old setup modal; the owner asked for
         a narrower panel (16 Sep 2026), and the setup form is one stacked
         column that reflows. */
      width={METHOD_CARD_V2 ? 640 : 560}
      title={pageSetup ? `${pageSetup.name} ${card ? 'setup' : 'configuration'}` : (single?.name ?? family?.channel ?? '')}
      /* One header, not two.

         The panel had the kit's own head (name + count + close) and then a
         banner immediately under it repeating the same two facts beside a tile.
         Merged: the tile, the name, the blurb and the numbers are one block, and
         the segment bar is gone — three grey slabs restated a count that is
         already written next to them in words.

         It moves with the page, so a pushed page never shows the head of the
         one under it. */
      head={
        top ? (
          <motion.div key={key} className="bm8__dwstack" {...slide}>
            {/* Named for where it goes. "Back" alone asks you to remember what
                was under this page; the family's name says it. On the line the
                close button already sits on — the panel's two ways out, level
                with each other. */}
            {backTo && (
              <button type="button" className="bm8__back" onClick={() => leaveThen(onBack, true)}>
                <ArrowLeft size={14} strokeWidth={2} aria-hidden />
                {backTo}
              </button>
            )}
            {pageSetup ? (
              <div className="bm8__dwhead">
                <span className="bm8__dwtile bm8__dwtile--logo" aria-hidden>
                  <MethodIcon name={pageSetup.name} size={32} />
                </span>
                <h2 className="bm8__dwtitle">{pageSetup.name}</h2>
                {/* Why Save is dead, stated where it stays in view: the head does
                    not scroll, and a scrolled-past section says it to nobody. */}
                {setupStatus && <Badge tone="notice">{setupStatus}</Badge>}
              </div>
            ) : family ? (
              <div className={`bm8__dwhead is-${family.tint}`}>
                <span className="bm8__dwtile" aria-hidden>
                  <family.icon size={20} strokeWidth={1.8} />
                </span>
                <h2 className="bm8__dwtitle">{single ? single.name : family.channel}</h2>
              </div>
            ) : null}
          </motion.div>
        ) : undefined
      }
      actions={
        soloOpen ? (
          <>
            <Button
              variant="ghost"
              onClick={() => {
                enrol.onCancelCard()
                onClose()
              }}
            >
              Cancel
            </Button>
            <Button variant="brand" disabled={soloIssue !== null} onClick={enrol.onSave}>
              Save
            </Button>
          </>
        ) : pageSetup ? (
          <>
            {/* Cancel goes where Back goes when there is somewhere to go back
                to. Closing the whole panel from a pushed page would throw away
                the family along with the form. */}
            <Button variant="ghost" onClick={under ? onBack : onClose}>
              Cancel
            </Button>
            <Button variant="brand" disabled={!canSaveSetup} onClick={saveSetup}>
              Save
            </Button>
          </>
        ) : (
          /* Through the guard, like the Drawer's own close above. The footer
             branches on `pageSetup` but the guard watches the CARD's draft, so
             once setup moved into the card (18 Sep 2026) this button sat on
             screen beside a dirty form and threw it away without asking. */
          <Button variant="ghost" onClick={() => leaveThen(onClose, false)}>
            Close
          </Button>
        )
      }
    >
      <motion.div key={key} ref={pageRef} {...slide}>
        {/* No overview card at the top of any page. It restated the method's
            description, a status the head and the list already carry, and the
            group the Back button already names — a grey block to read past
            before the form. Removed on the owner's word, 15 Sep 2026. */}
        {pageSetup ? (
          <div className="bm8__dw">
            <SetupBody method={pageSetup} card={card} draft={draft} />
          </div>
        ) : family && top?.kind === 'settings' ? (
          <div className="bm8__dw">
            <SettingsPane
              family={family}
              methods={wholeFamily}
              famSettings={famSettings}
              ownSettings={ownSettings}
              behaviour={behaviour}
              onBehaviour={onBehaviour}
              onLink={openLink}
            />
          </div>
        ) : family ? (
          <div className="bm8__dw">
            {hasSettings && (
              <div className="bm8__dwtabs" role="tablist" aria-label={`${family.channel} panes`}>
                <button
                  role="tab"
                  type="button"
                  aria-selected={pane === 'methods'}
                  data-tour="drawer-tab-methods"
                  className={`bm8__dwtab ${pane === 'methods' ? 'is-on' : ''}`}
                  onClick={() => setPane('methods')}
                >
                  {!TAB_ICONLESS && <ShieldCheck size={14} strokeWidth={1.9} aria-hidden />}
                  Methods
                </button>
                <button
                  role="tab"
                  type="button"
                  aria-selected={pane === 'settings'}
                  data-tour="drawer-tab-settings"
                  className={`bm8__dwtab ${pane === 'settings' ? 'is-on' : ''}`}
                  onClick={() => setPane('settings')}
                >
                  {!TAB_ICONLESS && <Settings size={14} strokeWidth={1.9} aria-hidden />}
                  Settings
                </button>
              </div>
            )}

            {pane === 'methods' || !hasSettings ? (
              <>
                {/* Same list, same panel, and a row that means two different
                    things depending on who opened it. The admin's toggle enables
                    a method for the tenant; the person's picks the one that runs
                    for them, and Edit opens their own details inline rather than
                    the tenant's connection to a provider. */}
                {inside.length === 0 ? (
                  <EmptyState
                    compact
                    icon={ShieldCheck}
                    title="No methods in this group"
                    blurb={isUser ? "Your admin hasn't turned any on." : 'Set the filter to All methods to see them.'}
                  />
                ) : (
                  <>
                  {isUser && <ProfileFacts methods={inside} />}
                  {isUser && family?.channel === 'miniOrange Authenticator' && (
                    /* The live page's banner above the three methods (7 Oct 2026). */
                    <Callout tone="notice">
                      Please ensure the miniOrange Authenticator application is updated to version 4.0.0 or higher before proceeding with the configuration process.
                    </Callout>
                  )}
                  <div className={`bm8__list${soloOpen ? ' is-bare' : ''}`} data-tour="drawer-methods">
                    {inside.map((m) =>
                      isUser && soloOpen ? (
                        <div key={m.id} className="bmu__form bmu__form--bare">
                          <EnrolForm
                            methodId={m.id}
                            bare
                            shape={enrolShapeFor(m.id)}
                            draft={enrol.draft}
                            onDraft={enrol.onDraft}
                            questions={enrol.questions}
                            grid={enrol.grid}
                            onCancel={enrol.onCancelCard}
                            onSave={enrol.onSave}
                          />
                        </div>
                      ) : isUser ? (
                        <UserMethodCard
                          key={m.id}
                          m={m}
                          enrolled={enrol.configured.includes(m.id)}
                          ready={enrol.ready.includes(m.id)}
                          isActive={enrol.active === m.id}
                          open={enrol.openCard === m.id}
                          onOpen={(o) => enrol.onOpenCard(o ? m.id : null)}
                          onCancel={enrol.onCancelCard}
                          onActivate={(on) => enrol.onActivate(m.id, on)}
                          draft={enrol.openCard === m.id ? enrol.draft : {}}
                          onDraft={enrol.onDraft}
                          onSave={enrol.onSave}
                          questions={enrol.questions}
                          grid={enrol.grid}
                        />
                      ) : (
                        <MethodCard
                          key={m.id}
                          m={m}
                          onToggle={onToggle}
                          isDefault={defaultMethod === m.id}
                          onSetup={openInCard}
                          onMakeDefault={onMakeDefault}
                          setup={
                            cardSetup?.id === m.id ? (
                              <CardSetup
                                method={m}
                                status={setupStatus}
                                canSave={canSaveSetup}
                                onCancel={() => setInCard(null)}
                                onSave={saveSetup}
                              >
                                <SetupBody method={m} card={card} draft={draft} />
                              </CardSetup>
                            ) : undefined
                          }
                        />
                      ),
                    )}
                  </div>
                  </>
                )}
              </>
            ) : (
              <SettingsPane
                family={family}
                methods={wholeFamily}
                famSettings={famSettings}
                ownSettings={ownSettings}
                behaviour={behaviour}
                onBehaviour={onBehaviour}
                onLink={openLink}
              />
            )}
          </div>
        ) : null}
      </motion.div>
    </Drawer>
  )
}

/* What a setup shows, on its page or in its card: an authenticator app's
   install-and-scan card, Microsoft Push's server, or the integration's form. */
function SetupBody({
  method,
  card,
  draft,
}: {
  method: AuthMethod
  card: ReturnType<typeof setupCardFor>
  draft: SetupDraft
}) {
  if (card?.kind === 'app')
    return <AppSetupCard method={method} card={card} passcode={draft.passcode} onPasscode={draft.setPasscode} />
  if (card?.kind === 'nps') return <NpsSetupCard servers={NPS_SERVERS} value={draft.server} onChange={draft.setServer} />
  return <SetupForm draft={draft} />
}

/* A setup open in its method's card: the setup, then Cancel and Save on the
   card's own last line, with what still blocks Save beside them.

   It takes focus when it opens — the button that opened it has just gone — and
   hands it back to the card's control when it shuts. */
function CardSetup({
  method,
  status,
  canSave,
  onCancel,
  onSave,
  children,
}: {
  method: AuthMethod
  status: string | null
  canSave: boolean
  onCancel: () => void
  onSave: () => void
  children: ReactNode
}) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = box.current
    if (!el) return
    el.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    el.focus({ preventScroll: true })
    const cardEl = el.closest('.bm8__card')
    return () => {
      /* Only when focus went down with the setup — never away from something
         the person has since moved to. */
      const active = document.activeElement
      if (active && active !== document.body && cardEl?.contains(active) === false) return
      /* Set up, Edit or Configure — the last button before the switch, after
         any Make default. */
      requestAnimationFrame(() => {
        if (!cardEl?.isConnected) return
        const opener = [...cardEl.querySelectorAll<HTMLElement>('.bm8__right button:not([role="switch"])')].at(-1)
        opener?.focus({ preventScroll: true })
      })
    }
  }, [])

  return (
    <div ref={box} className="bm8__cardsetup" role="group" aria-label={`${method.name} setup`} tabIndex={-1}>
      {children}
      <div className="bm8__cardfoot">
        {status && <span className="bm8__cardstatus">{status}</span>}
        <Button variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="brand" size="sm" disabled={!canSave} title={status ?? undefined} onClick={onSave}>
          Save
        </Button>
      </div>
    </div>
  )
}

/* The Settings pane.

   No `bv5` wrapper any more: the row moved into its own module with its own
   stylesheet, so it no longer depends on which screen is rendering it.

   Scope is stated rather than implied: a family setting changes every method in
   the family, and an admin editing "OTP length" from a drawer titled SMS has to
   know it lands on all three SMS methods, not just the one they were looking
   at. */
function SettingsPane({
  family,
  methods,
  famSettings,
  ownSettings,
  behaviour,
  onBehaviour,
  onLink,
}: {
  family: Family
  /** The methods the family's shared settings reach — named in the note and the section. */
  methods: AuthMethod[]
  famSettings: MfaSetting[]
  ownSettings: { m: AuthMethod; settings: MfaSetting[] }[]
  behaviour: MfaValues
  onBehaviour: (p: MfaValues) => void
  /** A row that is a way through to a page, rather than a value, was pressed. */
  onLink?: (settingId: string) => void
}) {
  const read = (key: string, fallback: MfaValue): MfaValue => behaviour[key] ?? fallback

  /* A search result names the setting (Proposed): bring its row into view and put focus on its control. */
  const { screen } = useBrand()
  const field = screen.name === 'methods' ? screen.field : undefined
  const pane = useRef<HTMLDivElement>(null)
  useEffect(() => {
    /* Once per navigation: the pane opened again later, while the route still names the field, leaves focus alone. */
    return field ? firstFocus(screen, () => focusSetting(pane.current, field)) : undefined
  }, [field, screen])

  /* Who a change here reaches, said once at the top of the pane in its own note,
     naming the methods rather than leaving the reader to count them. A family
     whose only "setting" is a way through to another page changes nothing
     itself, so it gets no note and no "Shared settings" heading. */
  const onlyLinks = famSettings.length > 0 && famSettings.every((s) => s.field.kind === 'link')
  const names = methods.map((m) => m.name)
  const named = names.length <= 1 ? (names[0] ?? family.channel) : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
  const notes = [
    famSettings.length > 0 &&
      !onlyLinks &&
      (methods.length > 1
        ? `Shared settings apply to every ${family.channel} method: ${named}.`
        : `These settings apply to everyone who uses ${named}.`),
    ownSettings.length > 0 && methods.length > 1 && "Settings under a method's name apply to that method only.",
  ].filter((x): x is string => Boolean(x))

  /* Security Questions: "Questions to verify" can't be more than "Questions to
     configure". Lowering the limit brings verify down with it, and verify only
     offers what the limit allows. */
  /* OTP length and validity are one value for SMS and Email with the testers' sheet (`familySettingKey`): written to the
     shared key from either drawer, and read back from it. Every other family setting is keyed as it always was. */
  const readFamily = (id: string, fallback: MfaValue): MfaValue => readFamilySetting(behaviour, family.channel, id, fallback)
  const writeFamily = (id: string, v: MfaValue) => {
    const key = familySettingKey(family.channel, id)
    if (key !== KBA_LIMIT_KEY) return onBehaviour({ [key]: v })
    const verifySetting = famSettings.find((x) => x.id === 'kba-verify')
    if (!verifySetting || verifySetting.field.kind !== 'number') return onBehaviour({ [key]: v })
    const verify = Number(read(KBA_VERIFY_KEY, fieldValue(verifySetting.field)))
    const next = clampVerify(verify, Number(v), verifySetting.field.options)
    onBehaviour(next === verify ? { [key]: v } : { [key]: v, [KBA_VERIFY_KEY]: next })
  }
  const limitSetting = famSettings.find((x) => x.id === 'kba-limit')
  const kbaLimit = limitSetting ? Number(read(KBA_LIMIT_KEY, fieldValue(limitSetting.field))) : null
  const shown = (setting: MfaSetting): MfaSetting =>
    setting.id === 'kba-verify' && kbaLimit !== null && setting.field.kind === 'number'
      ? { ...setting, field: { ...setting.field, options: setting.field.options.filter((n) => n <= kbaLimit) } }
      : setting

  return (
    <div className="bm8__settings" data-tour="drawer-settings" ref={pane}>
      {!SETTINGS_NO_NOTE && notes.length > 0 && (
        <Note title="Note" className="bm8__setnote">
          {notes.map((n) => (
            <p key={n}>{n}</p>
          ))}
        </Note>
      )}

      {famSettings.length > 0 && (
        <section>
          <h3 className="bm8__setlabel">{methods.length > 1 && !onlyLinks ? 'Shared settings' : 'Settings'}</h3>
          <div className="bm8__setlist">
            {famSettings.map((s) => {
              return (
                <SettingField
                  key={s.id}
                  setting={shown(s)}
                  extra={wasIn(s)}
                  value={readFamily(s.id, fieldValue(s.field))}
                  onChange={(v) => (s.field.kind === 'link' ? onLink?.(s.id) : writeFamily(s.id, v))}
                  /* Revealed settings store against the same scope as the row
                     that revealed them, so a custom SMS gateway is remembered
                     per family the way every other family setting is. */
                  child={{
                    read: (id, fb) => read(settingKey('family', family.channel, id), fb),
                    write: (id, v) => onBehaviour({ [settingKey('family', family.channel, id)]: v }),
                  }}
                />
              )
            })}
          </div>
        </section>
      )}

      {ownSettings.map(({ m, settings }) => (
        <section key={m.id}>
          <h3 className="bm8__setlabel">{m.name}</h3>
          <div className="bm8__setlist">
            {settings.map((s) => {
              const key = settingKey('method', m.id, s.id)
              return (
                <SettingField
                  key={s.id}
                  setting={s}
                  extra={wasIn(s)}
                  value={read(key, fieldValue(s.field))}
                  onChange={(v) => (s.field.kind === 'link' ? onLink?.(s.id) : onBehaviour({ [key]: v }))}
                  child={{
                    read: (id, fb) => read(settingKey('method', m.id, id), fb),
                    write: (id, v) => onBehaviour({ [settingKey('method', m.id, id)]: v }),
                  }}
                />
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}

function MethodCard({
  m,
  onToggle,
  isDefault,
  onSetup,
  onMakeDefault,
  as: Tag = 'div',
  setup,
  reserveMark = false,
}: {
  m: AuthMethod
  onToggle: (id: string, on: boolean) => void
  isDefault: boolean
  onSetup: (m: AuthMethod) => void
  onMakeDefault: (id: string) => void
  /** `li` on the page's list, `div` inside the slider's. */
  as?: 'div' | 'li'
  /** The method's setup, open in the card — the slider's cards only. */
  setup?: ReactNode
  /** On the page's list, where the rows around it end in a chevron: reserve the
      mark slot so this row's switch stands in the same column. */
  reserveMark?: boolean
}) {
  const blocked = methodBlocker(m)
  /* A method that is on with nothing left in its pool says so on its card for as long as that is true, not only in the
     toast at the moment it was switched on (the testers' sheet, 28 Nov 2026). */
  const standing = SHEET_FIXES ? standingBalanceWarning(m) : null
  /* With methodActionsBelow the card's worded actions go under its description and the right end keeps the switch. */
  const controls = (
    <MethodControls
      m={m}
      isDefault={isDefault}
      onToggle={onToggle}
      onSetup={onSetup}
      onMakeDefault={onMakeDefault}
      setupOpen={!!setup}
      part={ACTIONS_BELOW ? 'switch' : 'all'}
    />
  )
  const actions = ACTIONS_BELOW ? (
    <MethodControls m={m} isDefault={isDefault} onToggle={onToggle} onSetup={onSetup} onMakeDefault={onMakeDefault} setupOpen={!!setup} part="actions" />
  ) : null

  /* Head and foot (rollout `methodCardV2`), in a family's panel only: the page's list rows keep their one line. */
  if (METHOD_CARD_V2 && Tag === 'div') {
    const props = { m, isDefault, onToggle, onSetup, onMakeDefault, setupOpen: !!setup }
    return (
      <div className={`bm8__card bm8__card--method is-v2 ${blocked ? 'is-off' : ''}${setup ? ' is-setup' : ''}`}>
        <span className="bm8__tile bm8__tile--logo" aria-hidden>
          <MethodIcon name={m.name} size={36} />
        </span>
        <div className="bm8__info">
          <span className="bm8__name">
            {m.name}
            {m.summary && <TipDot text={m.description} label={`About ${m.name}`} />}
            {m.alsoRecovery && <i className="bm8__badge bm8__badge--use">Recovery</i>}
            {m.tier === 'Phishing-resistant' && (
              <i className="bm8__badge">
                <ShieldCheck size={11} strokeWidth={2.2} aria-hidden />
                Phishing-resistant
              </i>
            )}
            {isDefault && (
              <i className="bm8__badge bm8__badge--default">
                <Star size={11} strokeWidth={2.2} aria-hidden />
                Default
              </i>
            )}
          </span>
          <span className="bm8__blurb">{m.summary ?? m.description}</span>
          {standing && !NOBAL_FOOT && <span className="bm8__nobal">{standing}</span>}
        </div>
        <div className="bm8__right">
          <MethodControls {...props} part="toggle" />
        </div>
        {/* The foot: where to read and what to set up on the left, what to do to this method on the right. Gone when
            it holds nothing (auth-methods.css). */}
        <div className="bm8__mfoot">
          <MethodLinks m={m} side="admin" />
          <MethodControls {...props} part="buttons" />
        </div>
        {standing && NOBAL_FOOT && (
          <p className="bm8__nobalfoot">
            <CircleAlert size={14} strokeWidth={2.2} aria-hidden />
            {standing}
          </p>
        )}
        {setup && <div className="bm8__msetup">{setup}</div>}
      </div>
    )
  }

  return (
    <Tag className={`bm8__card bm8__card--method ${blocked ? 'is-off' : ''}${setup ? ' is-setup' : ''}${standing && NOBAL_FOOT ? ' has-foot' : ''}`}>
      <span className="bm8__tile bm8__tile--logo" aria-hidden>
        <MethodIcon name={m.name} size={36} />
      </span>

      <div className="bm8__info">
        <span className="bm8__name">
          {m.name}
          {/* The tip only where the line below cannot hold the whole
              description (owner, 18 Sep 2026: "add a one-liner for each
              card") — either because a shorter `summary` is being shown, or
              because the description is long enough to be clipped on a row
              carrying a balance chip. Where the line IS the description, a tip
              would repeat what is already on screen. Straight after the name, before
              any chip (owner, 22 Sep 2026: "heading, info, and then whatever else"). */}
          {m.summary && <TipDot text={m.description} label={`About ${m.name}`} />}
          {/* Recovery keeps its chip, because nothing else on the row says it: a
              method can be a second factor and a way back in at once. */}
          {m.alsoRecovery && <i className="bm8__badge bm8__badge--use">Recovery</i>}
          {m.tier === 'Phishing-resistant' && (
            <i className="bm8__badge">
              <ShieldCheck size={11} strokeWidth={2.2} aria-hidden />
              Phishing-resistant
            </i>
          )}
          {isDefault && (
            <i className="bm8__badge bm8__badge--default">
              <Star size={11} strokeWidth={2.2} aria-hidden />
              Default
            </i>
          )}
        </span>
        <span className="bm8__blurb">{m.summary ?? m.description}</span>
        {standing && !NOBAL_FOOT && <span className="bm8__nobal">{standing}</span>}
        {/* The method's live links, the admin's (rollout `methodLinksAdmin`). */}
        <MethodLinks m={m} side="admin" />
        {actions}
      </div>

      <div className="bm8__right">
        {/* The panel's cards have no chevrons to line up with, so they keep the
            controls on their own. */}
        {reserveMark ? (
          <RowEnd control={controls} />
        ) : (
          controls
        )}
      </div>
      {/* The card's foot, as the builder's rule cards say what is wrong (rollout `noBalanceFoot`). */}
      {standing && NOBAL_FOOT && (
        <p className="bm8__nobalfoot">
          <CircleAlert size={14} strokeWidth={2.2} aria-hidden />
          {standing}
        </p>
      )}
      {setup}
    </Tag>
  )
}

/* `PHONE`, `subscribePhone` and `isPhone` stood here: the media query behind
   the upload button's two forms. `UploadCaButton`, the gear that replaced them
   (23 Sep 2026), went on 30 Sep: CAC Card's row opens its CA chains itself —
   see `caChainsRow`. */

/* A method's own controls — the switch, and whatever else it offers beside it.

   On the method row, and on a family row whose family holds only this method
   (see `familyRow`). One component, so a method reads the same wherever its
   controls turn up. */
function MethodControls({
  m,
  isDefault,
  onToggle,
  onSetup,
  onMakeDefault,
  compact,
  setupOpen = false,
  part = 'all',
}: {
  /** `actions`: the token inventory button only, for under a card's description; `switch`: everything else; `all`: both
      in one row, as every list row has them (methodActionsBelow). */
  part?: 'all' | 'actions' | 'switch' | 'toggle' | 'buttons'
  m: AuthMethod
  isDefault: boolean
  onToggle: (id: string, on: boolean) => void
  onSetup: (m: AuthMethod) => void
  /* Absent on a list row that also opens a page: a star, a switch and a
     chevron do not fit the end of one row, and the family it belongs to is
     where that method is made the default. */
  onMakeDefault?: (id: string) => void
  /* On a list row, where it shares a column with the switches down the page:
     "Make default" becomes a star, and there is no Edit — the row itself opens
     the configuration. */
  compact?: boolean
  /* The setup is open in the card: the button that opened it goes, since the
     card now holds Cancel and Save. The switch stays. */
  setupOpen?: boolean
}) {

  /* Whether this method could be the default, on the same rule the section that
     used to own this decision applied: the sheet says which methods qualify, and
     a default that is switched off or not yet configured is a default that
     cannot run.

     The decision moved onto the card because it is a fact ABOUT a method, and it
     was being made in a full-width section of its own that listed the methods
     again in order to ask about them. Two places showing the same catalogue, one
     of them only so you could point at a row in it. Now the row is the control:
     the one that holds it wears the badge, and the handful that could take it
     offer to. */
  const canBeDefault = canServeAsDefault(m)

  /* Edit only where the configuration is worth returning to — see
     `hasConfigPage`. A compact row opens that page itself, so it carries no
     button for it. */
  const canEdit = hasConfigPage(m) && !compact
  /* "Manage tokens" once Display Token is configured; null for every other method. */
  const tokenLabel = m.configured ? tokenButtonLabel(m) : null

  /* One shape, whatever state the method is in: the actions it offers, then the
     switch slot at the end.

     The slot is drawn even where there is nothing to put in it — a method that
     is not configured yet cannot be switched on — because these rows sit in a
     list and the switches have to read as a column. Before this, "Configure"
     alone sat where the switches were and the column stopped dead at every
     unconfigured row (owner, 18 Sep 2026).

     A method that has not been configured shows the one thing you can do, and
     earns its switch by being set up. The one method that is not a choice says
     "Always on" in the slot instead: a disabled toggle is still a control, and
     invites the click it then refuses. */
  /* Only the token inventory moves under the description; Make default, Edit and Configure keep the place they have on
     every other row (owner, 11 Dec: "not both, only one; mark as default can be same place like other"). */
  /* methodCardV2 splits the row in two: `toggle` is the switch alone, `buttons` everything else. */
  const words = part === 'all' || part === 'switch' || part === 'buttons'
  const tokens = part === 'all' || part === 'actions' || part === 'buttons'
  const gear = part === 'all' || part === 'switch' || part === 'buttons'
  const rest = part === 'all' || part === 'switch' || part === 'toggle'
  if (part === 'actions' && !(m.configured && !m.locked && tokenLabel)) return null
  return (
    <div className={part === 'actions' ? 'bm8__acts' : 'bm8__ctlrow'}>
      {/* Offered only where it is available and not already true. The method
          that IS the default says so with the badge on its name and needs no
          button — there is nothing to press. */}
      {words && m.configured && !m.locked && canBeDefault && !isDefault && onMakeDefault && (
        compact ? (
          /* A star rather than the words: on a list row it sits in the column
             the switches line up in, and "Make default" in text would push the
             row's figures out of theirs. The label is the tooltip. */
          <IconButton
            icon={Star}
            label={`Make ${m.name} the default`}
            size="sm"
            tone="ghost"
            onClick={() => onMakeDefault(m.id)}
          />
        ) : (
          <Button variant="ghost" size="sm" onClick={() => onMakeDefault(m.id)}>
            <Star size={13} strokeWidth={2} aria-hidden />
            Make default
          </Button>
        )
      )}

      {/* Microsoft Push's NPS server, on a gear beside the switch (owner,
          23 Sep 2026: "add a gear icon only for the setup"). A worded button on
          every row in the drawer read as four things to do before any method
          would work; the gear is the same glyph the rows on the page use for
          settings, and its name is on its tooltip. */}
      {gear && m.configured && !m.locked && setupCardFor(m.id) && !setupOpen && (
        <IconButton icon={Settings} size="sm" tone="ghost" label={`Set up ${m.name}`} onClick={() => onSetup(m)} />
      )}

      {/* Display Token's inventory, beside its switch once a token is assigned
          — the same page its Set up opened. */}
      {tokens && m.configured && !m.locked && tokenLabel && (
        <Button variant="secondary" size="sm" onClick={() => onSetup(m)}>
          {tokenLabel}
        </Button>
      )}

      {/* Edit is the same control Set up was, in the same corner: one control
          that changes its name once the method is configured. */}
      {words && m.configured && !m.locked && canEdit && !setupOpen && (
        <Button variant="secondary" size="sm" onClick={() => onSetup(m)}>
          <Pencil size={13} strokeWidth={2} aria-hidden />
          Edit
        </Button>
      )}

      {/* "Configure", as a blue text button (owner, 16 Sep 2026). A boxed
          "Set up" was the heaviest thing on an unconfigured row — heavier than
          the switches on the configured rows around it, for the rows that do
          the least. */}
      {words && !m.configured && !m.locked && !setupOpen && (
        <Button variant="link" size="sm" onClick={() => onSetup(m)}>
          Configure
        </Button>
      )}

      {/* CAC Card's Upload CA chain gear stood here (21 Sep 2026). Its row
          opens the CA chains now — see `caChainsRow`. */}

      {rest && (
      <span className="bm8__rowswitch">
        {m.locked ? (
          <i className="bm8__always">Always on</i>
        ) : m.configured ? (
          <Toggle checked={m.active} onChange={(v) => onToggle(m.id, v)} label={`Enable ${m.name}`} words={ADMIN_WORDS} />
        ) : null}
      </span>
      )}
    </div>
  )
}

/* `PrimarySignIn` stood here — a block stating the two passwordless starts and
   the tenant default, written to be composed by both layouts. Password,
   Passkeys and Magic link are catalogue entries now and render as their own
   rows at the top of the list, so nothing had rendered this in a while; v2 was
   the last thing importing it, and v2 is gone. */

