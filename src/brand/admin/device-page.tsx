import { useEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import {
  Activity,
  ArrowLeft,
  Building2,
  Check,
  ChevronDown,
  Calendar,
  CircuitBoard,
  Clock,
  Cookie,
  Copy,
  Cpu,
  Database,
  Factory,
  FileCode,
  Fingerprint,
  Globe,
  HardDrive,
  Hash,
  Info,
  KeyRound,
  Languages,
  Laptop,
  Lock,
  LockOpen,
  Minus,
  MapPin,
  MemoryStick,
  Monitor,
  Network,
  Puzzle,
  ScrollText,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Ban,
  CirclePause,
  CirclePlay,
  Trash2,
  User,
  UserPlus,
  Users,
  Wifi,
  type LucideIcon,
} from 'lucide-react'

import { Badge, Button, Confirm, SearchBox, Tabs, TipDot } from '../kit'
import { Picker } from '../picker'
import { PageHead } from '../Shell'
import { shows } from '../rollout'
import { useBrand } from '../store'
import { devicePhoto } from './device-photos'
import { AuthStatus, CopyValue, DeviceUserList, DateTime, DeviceArt, DeviceMark, DeviceStatus, LastSeen, Maker, VersionPill } from './device-parts'
import { BrandMark, type Brand } from '../logos/BrandMark'
import { PlatformMark } from '../logos/PlatformMark'
import {
  DEACTIVATE_REASONS,
  deviceFacts,
  deviceProfile,
  enrolledAt,
  liveDevices,
  mobileSignals,
  stateOf,
  LATEST_AGENT,
  LATEST_APP,
  liveUserAudits,
  matchRate,
  METHOD_LABEL,
  methodsOf,
  usersOf,
  type LiveDevice,
  type ProfileField,
  type ProfileSection,
} from './devices-live-seed'

/* -----------------------------------------------------------------------------
   A device's page (rollout `devicesLive`, Design only; owner, 14 Dec 2026: "make this a little bit better … more icons
   … things can be copied … check how Microsoft does it, or our Windows settings … a functional inner page … not
   scalable"). Read against Intune's device page (Hardware: System, Enrollment, OS, Network, Storage; Last check-in;
   Encrypted, Jailbroken) and Windows Settings › About (a spec list with Copy), learn.microsoft.com, 14 Dec 2026.

   Head: the device drawn (type, OS), its name, status and last seen, and what can be done to it. Then the four facts
   an admin looks a device up by, each copyable. Then tabs: Overview (security and the spec list), the live console's
   own Hardware, Software and Network and location attributes, unchanged in content but one row each with an icon and a
   copy on the identifiers, and Sign-ins (the device's own audit rows).
   -------------------------------------------------------------------------- */

/** Tabs are registration methods; a device lists every method and user (rollout `deviceMethods`, Design only). */
const METHODS: boolean = shows('deviceMethods')

/** An authenticator device's page follows the team's Device details mockup (rollout `authDevicePage`, Design only). */
const AUTH_PAGE: boolean = shows('authDevicePage')
/** The head redone after the team's UEM device page: the table's device icon, status, who uses it, and a strip of the
    device's key facts; the depth stays in the tabs below (rollout `deviceHeroV2`, Design only, 17 Dec 2026). */
const HERO_V2: boolean = shows('deviceHeroV2')
/** The head as an IDP detail page's (rollout `deviceHeadIdp`; owner, 17 Dec 2026). */
const IDP_HEAD: boolean = shows('deviceHeadIdp')
const LIFECYCLE: boolean = shows('authLifecycle')
const ROUND3: boolean = shows('devicesRound3')
const ROUND4: boolean = shows('devicesRound4')
/** No user line on the card and no Status row in the authenticator Overview (rollout `devicePageTrim`; owner, 17 Dec 2026). */
const DEVICE_TRIM: boolean = shows('devicePageTrim')
/** The card's facts row is hidden for now (rollout `deviceFactsHidden`; owner, 17 Dec 2026: "hide this as of now"). */
const FACTS_HIDDEN: boolean = shows('deviceFactsHidden')
/** No Sign-ins tab (rollout `deviceNoSignInsTab`). */
const NO_SIGNINS_TAB: boolean = shows('deviceNoSignInsTab')
/** No MAC address in the head (rollout `deviceHeadNoMac`). */
const HEAD_NO_MAC: boolean = shows('deviceHeadNoMac')
/** Every card full width, two fields a row, values left-aligned (rollout `deviceSpecSheet`). */
const SPEC_SHEET: boolean = shows('deviceSpecSheet')
/** One user: no Associated users tab, the user in the head (rollout `deviceSingleUserHead`). */
const SINGLE_USER_HEAD: boolean = shows('deviceSingleUserHead')
/** An authenticator device with one user reads the same way: its actions are the device's own (rollout `authSingleUser`). */
const AUTH_SINGLE_USER: boolean = shows('authSingleUser')
const singleUser = (device: LiveDevice, auth: boolean) => SINGLE_USER_HEAD && (AUTH_SINGLE_USER || !auth) && usersOf(device).length === 1
/** An icon before each head identifier, Device ID and User, on the quiet meta line too (rollout `deviceHeadIcons`). */
const HEAD_ICONS: boolean = shows('deviceHeadIcons')
/** Five layouts for V2 › System details, picked beside Version (rollout `devicePageLayouts`). Kept per browser. */
const LAYOUTS: boolean = shows('devicePageLayouts')
/** One view only: V2, System details as Scroll with index, no Layout or Version picker (rollout `devicePageIndexOnly`). */
const INDEX_ONLY: boolean = shows('devicePageIndexOnly')
type DetailsLayout = 'side' | 'pills' | 'index' | 'folds' | 'grid'
const LAYOUT_KEY = 'idp.device-page-layout'
const LAYOUT_OPTIONS: { value: DetailsLayout; label: string }[] = [
  { value: 'side', label: 'Side list' },
  { value: 'pills', label: 'Section pills' },
  { value: 'index', label: 'Scroll with index' },
  { value: 'folds', label: 'Folded sections' },
  { value: 'grid', label: 'Card grid' },
]
const readLayout = (): DetailsLayout => {
  try {
    const v = localStorage.getItem(LAYOUT_KEY)
    return LAYOUT_OPTIONS.some((o) => o.value === v) ? (v as DetailsLayout) : 'index'
  } catch {
    return 'index'
  }
}
/** The UEM-style V2, picked on the page beside Current (rollout `devicePageV2`). Kept per browser. The basic head on
    both, on every kind of device; tabs only, no one-page version (owner, 18 Dec 2026: "keep this basic header for all 3 …
    one page is not optimal, so tabs is fine"). */
const PAGE_V2: boolean = shows('devicePageV2')
/** The head's Device ID in full (rollout `deviceHeadFullId`). */
const FULL_ID: boolean = shows('deviceHeadFullId')
type PageLook = 'current' | 'tabs'
/* Design opens on V2 (owner, 21 Dec 2026: "make the V2 … by default"); its own key, so an older Current pick stays put on
   the other lines and does not hide the new default here. */
const LOOK_KEY = LAYOUTS ? 'idp.device-page-look-v2' : 'idp.device-page-look'
const LOOK_DEFAULT: PageLook = LAYOUTS ? 'tabs' : 'current'
const LOOK_OPTIONS = [
  { value: 'current', label: 'Current' },
  { value: 'tabs', label: 'V2' },
]
const readLook = (): PageLook => {
  try {
    const v = localStorage.getItem(LOOK_KEY)
    return v === 'tabs' || v === 'current' ? v : LOOK_DEFAULT
  } catch {
    return LOOK_DEFAULT
  }
}

type PageTab = 'overview' | 'users' | 'hardware' | 'software' | 'network' | 'signins'

/** An icon for each attribute the live page lists; anything new falls back to Info. */
const FIELD_ICON: Record<string, LucideIcon> = {
  'Hard disk serial': HardDrive,
  Manufacturer: Factory,
  'RAM serials': MemoryStick,
  'TPM ID': ShieldCheck,
  'MAC address': Network,
  CPU: Cpu,
  'BIOS UUID': Fingerprint,
  'Motherboard serial': CircuitBoard,
  'Installation ID': Hash,
  Model: Laptop,
  'Machine SID': KeyRound,
  RAM: MemoryStick,
  'Device type': Monitor,
  'Is mobile device': Smartphone,
  'Operating system': Monitor,
  'Browser type': Globe,
  'Has session storage': Database,
  'Time zone': Clock,
  'User agent': FileCode,
  'Browser timezone': Clock,
  'Screen print': Monitor,
  'Canvas print': Fingerprint,
  'Browser language': Languages,
  'Browser plugins': Puzzle,
  'Has local storage': Database,
  'Has cookie': Cookie,
  'Current day': Calendar,
  'Proxy or VPN': ShieldAlert,
  'Connection type': Wifi,
  'IP address': Globe,
  ISP: Building2,
  City: MapPin,
  Region: MapPin,
  Country: MapPin,
}

/** Identifiers worth copying: an admin pastes these into a ticket or a search. */
const COPYABLE = new Set([
  'Hard disk serial',
  'RAM serials',
  'TPM ID',
  'MAC address',
  'BIOS UUID',
  'Motherboard serial',
  'Installation ID',
  'Machine SID',
  'User agent',
  'Canvas print',
  'IP address',
])

export function DevicePage({ device, onBack, onAudit, onDelete, startDeactivate = false }: {
  device: LiveDevice
  onBack: () => void
  onAudit: (which: 'user' | 'agent') => void
  onDelete: () => void
  /** Opened from the list's row menu on Deactivate: the page opens with its Deactivate dialog up. */
  startDeactivate?: boolean
}) {
  const store = useBrand()
  const [tab, setTab] = useState<PageTab>('overview')
  const [look, setLookState] = useState<PageLook>(() => (INDEX_ONLY ? 'tabs' : PAGE_V2 ? readLook() : 'current'))
  const setLook = (v: string) => {
    const next: PageLook = v === 'tabs' ? 'tabs' : 'current'
    setLookState(next)
    try {
      localStorage.setItem(LOOK_KEY, next)
    } catch {
      /* private mode: the pick lasts this visit */
    }
  }
  const [layout, setLayoutState] = useState<DetailsLayout>(() => (INDEX_ONLY ? 'index' : LAYOUTS ? readLayout() : 'side'))
  const setLayout = (v: string) => {
    const next = LAYOUT_OPTIONS.find((o) => o.value === v)?.value ?? 'index'
    setLayoutState(next)
    try {
      localStorage.setItem(LAYOUT_KEY, next)
    } catch {
      /* private mode: the pick lasts this visit */
    }
  }
  const [v2Tab, setV2Tab] = useState<'details' | 'users'>('details')
  const [deactivating, setDeactivating] = useState(startDeactivate)
  const [reason, setReason] = useState<string | null>(startDeactivate ? DEACTIVATE_REASONS[0] : null)
  const auth = AUTH_PAGE && device.kind === 'phone'
  const state = stateOf(device)
  const facts = deviceFacts(device)
  const sections = device.enrolled ? deviceProfile(device) : []
  const section = (id: ProfileSection['id']) => sections.find((s) => s.id === id)
  /* An authenticator device has the mockup's two tabs only (owner, 17 Dec 2026: "only add this two tabs and buttons"). */
  const tabs: { value: PageTab; label: string }[] = auth ? [
    { value: 'overview', label: 'Overview' },
    ...(singleUser(device, auth) ? [] : [{ value: 'users' as const, label: 'Associated users' }]),
  ] : [
    { value: 'overview', label: 'Overview' },
    ...((auth || HERO_V2) && !singleUser(device, auth) ? [{ value: 'users' as const, label: 'Associated users' }] : []),
    ...(section('hardware') && !auth ? [{ value: 'hardware' as const, label: 'Hardware' }] : []),
    ...(section('software') ? [{ value: 'software' as const, label: 'Software' }] : []),
    ...(section('network') ? [{ value: 'network' as const, label: 'Network and location' }] : []),
    ...(NO_SIGNINS_TAB ? [] : [{ value: 'signins' as const, label: 'Sign-ins' }]),
  ]
  const agent = METHODS ? methodsOf(device).includes('agent') : device.type === 'agent'
  const mobile = device.type === 'mobile'
  /* Suspend and Resume take effect at once, with Undo; Deactivate asks first, with a reason. */
  const setState = (next: LiveDevice['state'], word: string) => {
    const before = device
    liveDevices.update({ ...device, state: next, stateReason: undefined })
    store.showToast(`${device.name} ${word}.`, { label: 'Undo', run: () => liveDevices.update(before) })
  }
  const deactivate = () => {
    if (!reason) return
    const before = device
    liveDevices.update({ ...device, state: 'deactivated', stateReason: reason })
    store.showToast(`${device.name} deactivated.`, { label: 'Undo', run: () => liveDevices.update(before) }, { tone: 'removed' })
    setDeactivating(false)
  }

  const actions = (
    <>
      {auth && device.enrolled && state !== 'deactivated' && (
        <>
          {state === 'suspended' ? (
            <Button variant="secondary" size="sm" icon={CirclePlay} onClick={() => setState('active', 'resumed')}>
              Resume
            </Button>
          ) : (
            <Button variant="secondary" size="sm" icon={CirclePause} onClick={() => setState('suspended', 'suspended')}>
              Suspend
            </Button>
          )}
          <Button
            variant="secondary"
            size="sm"
            icon={Ban}
            onClick={() => {
              setReason(DEACTIVATE_REASONS[0])
              setDeactivating(true)
            }}
          >
            Deactivate
          </Button>
        </>
      )}
      {!auth && (
        <>
          <Button variant="secondary" size="sm" icon={ScrollText} onClick={() => onAudit('user')}>
            User audit
          </Button>
          {agent && (
            <Button variant="secondary" size="sm" icon={ScrollText} onClick={() => onAudit('agent')}>
              Agent audit
            </Button>
          )}
          {/* Red on the trigger (owner, 17 Dec 2026: "this can be red"); the confirm still asks. */}
          <Button variant={HERO_V2 ? 'danger' : 'secondary'} size="sm" icon={Trash2} onClick={onDelete}>
            Delete
          </Button>
        </>
      )}
      {/* A deactivated authenticator device can be deleted; an active one cannot (owner, 17 Dec 2026). */}
      {auth && LIFECYCLE && state === 'deactivated' && (
        <Button variant="danger" size="sm" icon={Trash2} onClick={onDelete}>
          Delete
        </Button>
      )}
    </>
  )

  const lookPicker = PAGE_V2 && !INDEX_ONLY ? (
    <span className="bdx-look">
      {LAYOUTS && look === 'tabs' && (
        <Picker label="System details layout" size="sm" prefix="Layout" value={layout} options={LAYOUT_OPTIONS} onChange={setLayout} />
      )}
      <Picker label="Page version" size="sm" prefix="Version" value={look} options={LOOK_OPTIONS} onChange={setLook} />
    </span>
  ) : null
  const v2 = INDEX_ONLY || (PAGE_V2 && look === 'tabs')
  /* V2: System details, and Associated users where the device has more than one user (an authenticator device always,
     unless `authSingleUser` reads its one user as an agent device's). */
  const v2Users = (auth && !singleUser(device, auth)) || usersOf(device).length > 1
  const v2Tabs = [
    { value: 'details' as const, label: 'System details' },
    ...(v2Users ? [{ value: 'users' as const, label: 'Associated users' }] : []),
  ]

  return (
    <div className={`bpage bdx${SPEC_SHEET ? ' bdx-sheet' : ''}${v2 ? ' bdx-v2 bdx-v2--tabs' : ''}`}>
      {lookPicker && <div className="bdx-look-row">{lookPicker}</div>}
      {IDP_HEAD ? (
        <DeviceHead device={device} auth={auth} actions={actions} onBack={onBack} />
      ) : HERO_V2 ? (
        <>
          {/* As the UEM device page: the way back on the left, the device's actions on the right, the name in the card. */}
          <div className="bdx-top">
            <nav className="bpage__crumbs" aria-label="Breadcrumb">
              <button type="button" className="bpage__crumb" onClick={onBack}>
                <span className="bpage__crumb-arrow" aria-hidden>
                  <ArrowLeft size={16} strokeWidth={2} />
                </span>
                <span className="bpage__crumb-label">All devices</span>
              </button>
            </nav>
            <div className="bdx-hero__act">{actions}</div>
          </div>
          <DeviceHero device={device} auth={auth} onUsers={() => setTab('users')} />
        </>
      ) : (
      <>
      <PageHead title={device.name} crumb={{ label: 'All devices', onClick: onBack }} />
      <section className="bdx-hero" aria-label="Device">
        <DeviceHeroArt device={device} maker={facts.maker} />
        <div className="bdx-hero__main">
          {auth ? (
            <div className="bdx-hero__line">
              <AuthStatus device={device} />
              {state === 'deactivated' && device.stateReason && <span className="bdx-state__why">{device.stateReason}</span>}
              <span className="bdx-hero__maker">
                <Maker name={facts.maker} /> · {device.os} · Last seen <LastSeen device={device} />
              </span>
            </div>
          ) : (
          <>
          <div className="bdx-hero__line">
            {auth ? <AuthStatus device={device} /> : <DeviceStatus device={device} />}
            {auth && state === 'deactivated' && device.stateReason && <span className="bdx-state__why">{device.stateReason}</span>}
            <span>{facts.kind}</span>
            {facts.model !== '—' && (
              <span className="bdx-hero__maker">
                <Maker name={facts.maker} /> {facts.model}
              </span>
            )}
            <span>{device.os.replace(/^Microsoft /, '')}</span>
          </div>
          <div className="bdx-hero__line bdx-hero__line--quiet">
            <span>
              Last seen <LastSeen device={device} />
            </span>
            <span>Registered by {device.reg === 'Self' ? 'the user' : device.reg === 'Admin' ? 'an admin' : 'CSV upload'}</span>
          </div>
          </>
          )}
        </div>
        <div className="bdx-hero__act">{actions}</div>
      </section>
      </>
      )}

      {!auth && !HERO_V2 && (
      <dl className="bdx-facts">
        <div>
          <dt>User</dt>
          <dd>
            <CopyValue value={device.email} label="User identifier" mono={false} />
          </dd>
        </div>
        <div>
          <dt>Device ID</dt>
          <dd>
            <CopyValue value={device.deviceId} label="Device ID" shown={device.deviceId ? `${device.deviceId.slice(0, 18)}…` : undefined} />
          </dd>
        </div>
        {agent ? (
          <div>
            <dt>MAC address</dt>
            <dd>
              <CopyValue value={device.mac} label="MAC address" />
            </dd>
          </div>
        ) : (
          <div>
            <dt>IP address</dt>
            <dd>
              <CopyValue value={facts.ip} label="IP address" />
            </dd>
          </div>
        )}
        <div>
          <dt>{agent ? 'Agent version' : mobile ? 'App version' : 'Browser'}</dt>
          <dd>
            {agent ? (
              <VersionPill version={device.agent} latest={LATEST_AGENT} />
            ) : mobile ? (
              <VersionPill version={device.app ?? ''} latest={LATEST_APP} />
            ) : (
              <span>{device.browser ?? '—'}</span>
            )}
          </dd>
        </div>
      </dl>
      )}

      {v2 ? (
        <>
          <Tabs className="bx-tabs--line bdx__tabs" name={device.name} value={v2Tab} onChange={setV2Tab} options={v2Tabs} />
          {v2Tab === 'users' && v2Users ? <AssociatedUsers device={device} /> : <V2Details device={device} auth={auth} layout={layout} />}
        </>
      ) : (
        <>
        <Tabs className="bx-tabs--line bdx__tabs" name={device.name} value={tab} onChange={setTab} options={tabs} />

        {tab === 'overview' && (auth && device.enrolled ? <AuthOverview device={device} /> : <Overview device={device} sections={sections} />)}
        {tab === 'overview' && METHODS && !auth && <Registration device={device} users={!HERO_V2} />}
        {tab === 'users' && <AssociatedUsers device={device} />}
        {(tab === 'hardware' || tab === 'software') && section(tab) && (
          <div className="bdx-grid bdx-grid--one">
            <SpecCard section={section(tab)!} device={device} />
          </div>
        )}
        {tab === 'network' && (
          <div className="bdx-grid">
            {section('network') && <SpecCard section={section('network')!} device={device} />}
            {section('location') && <SpecCard section={section('location')!} device={device} />}
          </div>
        )}
        {tab === 'signins' && <SignIns device={device} onAudit={() => onAudit('user')} />}
        </>
      )}
      {auth && (
        <Confirm
          open={deactivating}
          onClose={() => setDeactivating(false)}
          tone="removed"
          title={`Deactivate ${device.name}?`}
          confirmLabel="Deactivate"
          onConfirm={deactivate}
          more={
            <Picker
              label="Reason"
              placeholder="Choose a reason"
              width="fill"
              value={reason}
              options={DEACTIVATE_REASONS.map((r) => ({ value: r, label: r }))}
              onChange={setReason}
            />
          }
        >
          Its users can no longer approve sign-ins from it, and it stops sending security signals.
        </Confirm>
      )}
    </div>
  )
}

/* --- V2 after the team's UEM device page (rollout `devicePageV2`; owner, 18 Dec 2026) ---------------------------- */

interface V2Section {
  section: ProfileSection
  icon: LucideIcon
  /** Its key: the profile section's id, or "overview". */
  key: string
}

/** Overview's Device specifications, then the profile's own sections. */
function v2Sections(device: LiveDevice): V2Section[] {
  if (!device.enrolled) return []
  const profile = deviceProfile(device)
  return [
    { key: 'overview', icon: Info, section: { id: 'hardware', title: 'Overview', fields: overviewSpec(device, profile) } },
    ...profile.map((p) => ({ key: p.id, icon: SECTION_ICON[p.id], section: p })),
  ]
}

interface V2Pane {
  key: string
  icon: LucideIcon
  title: string
  /** What a property search looks through. */
  fields: ProfileField[]
  body: ReactNode
}

/** The panes: the profile's sections, or an authenticator device's specifications and signals. */
function v2Panes(device: LiveDevice, auth: boolean): V2Pane[] {
  if (auth && device.enrolled) {
    const facts = deviceFacts(device)
    const [, version] = device.os.match(/^\S+\s+(.+)$/) ?? []
    const deactivated = stateOf(device) === 'deactivated'
    return [
      {
        key: 'spec',
        icon: Info,
        title: 'Device specifications',
        fields: [
          ...(INDEX_ONLY ? [] : [{ label: 'Device ID', value: device.deviceId, tip: '' }]),
          { label: 'Platform', value: device.platform === 'ios' ? 'iOS' : 'Android', tip: '' },
          { label: 'Manufacturer', value: facts.maker, tip: '' },
          { label: 'Model', value: device.model ?? '—', tip: '' },
          { label: 'OS version', value: version ?? device.os, tip: '' },
          { label: 'App version', value: device.app ?? '—', tip: '' },
        ],
        body: <AuthSpecCard device={device} />,
      },
      {
        key: 'signals',
        icon: Activity,
        title: 'Security signals',
        fields: deactivated ? [] : mobileSignals(device).map((sig) => ({ label: sig.label, value: sig.value, tip: sig.tip })),
        body: <AuthSignalsCard device={device} />,
      },
    ]
  }
  return v2Sections(device).map(({ key, icon, section }) => ({
    key,
    icon,
    title: section.title,
    fields: section.fields,
    body: (
      <>
        <SpecCard section={section} icon={icon} device={device} />
        {key === 'overview' && METHODS && !auth && <Registration device={device} users={false} />}
      </>
    ),
  }))
}

/** V2 › System details, as the UEM page has it: a section list and a property search on the left, the section on the
    right, one field a row. A search lists every matching field, grouped by section. */
function V2Details({ device, auth, layout = 'side' }: { device: LiveDevice; auth: boolean; layout?: DetailsLayout }) {
  const panes = v2Panes(device, auth)
  const [at, setAt] = useState(panes[0]?.key ?? '')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<string[]>(() => (panes[0] ? [panes[0].key] : []))
  /* Scroll with index: one section is marked at a time, the last one whose top has passed a line near the top of the
     scroll area; at the bottom, the last section. A jump from the index holds its section until the scroll settles, so
     the mark does not run through the sections passed on the way (owner, 21 Dec 2026). */
  const [inView, setInView] = useState(panes[0]?.key ?? '')
  const jumping = useRef<{ key: string; timer: number } | null>(null)
  const paneKeys = panes.map((p) => p.key).join('|')
  useEffect(() => {
    if (layout !== 'index' || q.trim()) return
    const keys = paneKeys.split('|')
    /* Read on every scroll: a handful of sections, no frame wait (a hidden tab pauses animation frames). The scroll
       area is looked up each time, since the page can mount before it sits in the console's scrolling main. */
    const read = () => {
      if (jumping.current) return
      const first = document.getElementById(`bdx-sec-${keys[0]}`)
      if (!first) return
      const scroller: HTMLElement | null = first.closest('.bshell__main')
      const top = scroller ? scroller.getBoundingClientRect().top : 0
      const line = top + 96
      const atEnd = scroller ? scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 4 : window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4
      /* A page too short to scroll reads as "at the end" from the start and would mark the last section; nothing moves
         there, so the mark stays where it is (the first section, or the one last clicked). */
      const scrolls = scroller ? scroller.scrollHeight > scroller.clientHeight + 4 : document.documentElement.scrollHeight > window.innerHeight + 4
      if (INDEX_ONLY && !scrolls) return
      let on = keys[0]
      if (atEnd) on = keys[keys.length - 1]
      else
        for (const k of keys) {
          const el = document.getElementById(`bdx-sec-${k}`)
          if (el && el.getBoundingClientRect().top <= line) on = k
        }
      setInView(on)
    }
    const onScroll = () => {
      /* A jump ends once the scroll has been still for a moment. */
      if (jumping.current) {
        window.clearTimeout(jumping.current.timer)
        jumping.current.timer = window.setTimeout(() => {
          jumping.current = null
          /* The section clicked keeps the mark even where it cannot reach the top (near the page's end); the next
             scroll of the admin's own reads again (rollout `devicePageIndexOnly`). */
          if (!INDEX_ONLY) read()
        }, 140)
        return
      }
      read()
    }
    read()
    /* Capture: a scroll in any area reaches here (scroll events do not bubble). */
    document.addEventListener('scroll', onScroll, { passive: true, capture: true })
    return () => document.removeEventListener('scroll', onScroll, { capture: true })
  }, [layout, q, paneKeys])
  const jumpTo = (key: string) => {
    /* While a search is open the sections are not on the page; put them back first, so there is somewhere to jump to. */
    if (INDEX_ONLY && q) flushSync(() => setQ(''))
    else setQ('')
    setInView(key)
    if (jumping.current) window.clearTimeout(jumping.current.timer)
    /* If the page does not move (already there), the hold lets go on its own. */
    jumping.current = { key, timer: window.setTimeout(() => (jumping.current = null), 900) }
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    document.getElementById(`bdx-sec-${key}`)?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' })
  }
  if (!panes.length) return <Overview device={device} sections={[]} />
  const query = q.trim().toLowerCase()
  const hits = query
    ? panes
        .map((p) => ({ ...p, fields: p.fields.filter((f) => `${f.label} ${f.value}`.toLowerCase().includes(query)) }))
        .filter((p) => p.fields.length > 0)
    : []
  const cur = panes.find((p) => p.key === at) ?? panes[0]
  const search = <SearchBox value={q} onChange={setQ} placeholder="Find a property" label="Find a property" block />
  const found = hits.length ? (
    hits.map((h) => <SpecCard key={h.key} section={{ id: 'hardware', title: h.title, fields: h.fields }} icon={h.icon} device={device} />)
  ) : (
    <p className="bdx-v2d__none">No property matches “{q.trim()}”</p>
  )

  /* 2. Section pills: the sections as one row of pills, the picked one below; the search on the row's right. */
  if (layout === 'pills')
    return (
      <div className="bdx-v2l bdx-v2l--pills">
        <div className="bdx-v2l__bar">
          <div className="bdx-v2l__pills" role="group" aria-label="Sections">
            {panes.map(({ key, icon: Icon, title }) => (
              <button
                key={key}
                type="button"
                className={`bdx-v2l__pill${!query && key === cur.key ? ' is-on' : ''}`}
                aria-pressed={!query && key === cur.key}
                onClick={() => {
                  setAt(key)
                  setQ('')
                }}
              >
                <Icon size={14} strokeWidth={1.9} aria-hidden />
                {title}
              </button>
            ))}
          </div>
          <div className="bdx-v2l__find">{search}</div>
        </div>
        <div className="bdx-v2d__panel">{query ? found : cur.body}</div>
      </div>
    )

  /* 3. Scroll with index: every section on one page, a sticky index on the left that jumps to each. */
  if (layout === 'index')
    return (
      <div className={`bdx-v2d bdx-v2d--index${INDEX_ONLY ? ' bdx-v2d--final' : ''}`}>
        <aside className="bdx-v2d__side">
          {search}
          <nav className="bdx-v2d__nav" aria-label="Jump to a section">
            {panes.map(({ key, icon: Icon, title }) => (
              <button
                key={key}
                type="button"
                className={`bdx-v2d__item${!query && key === inView ? ' is-on' : ''}`}
                aria-current={!query && key === inView ? 'location' : undefined}
                onClick={() => jumpTo(key)}
              >
                <Icon size={16} strokeWidth={1.9} aria-hidden />
                {title}
              </button>
            ))}
          </nav>
        </aside>
        <div className="bdx-v2d__panel">
          {query
            ? found
            : panes.map((p) => (
                <div key={p.key} id={`bdx-sec-${p.key}`} className="bdx-v2l__anchor">
                  {p.body}
                </div>
              ))}
        </div>
      </div>
    )

  /* 4. Folded sections: one row per section, the first open; open as many as you like. */
  if (layout === 'folds')
    return (
      <div className="bdx-v2l bdx-v2l--folds">
        <div className="bdx-v2l__find bdx-v2l__find--top">{search}</div>
        {query ? (
          <div className="bdx-v2d__panel">{found}</div>
        ) : (
          <div className="bdx-v2l__folds">
            {panes.map(({ key, icon: Icon, title, body }) => {
              const on = open.includes(key)
              return (
                <section key={key} className={`bdx-v2l__fold${on ? ' is-open' : ''}`}>
                  <button
                    type="button"
                    className="bdx-v2l__fold-head"
                    aria-expanded={on}
                    onClick={() => setOpen(on ? open.filter((k) => k !== key) : [...open, key])}
                  >
                    <Icon size={16} strokeWidth={1.9} aria-hidden />
                    <span className="bdx-v2l__fold-title">{title}</span>
                    <ChevronDown size={16} strokeWidth={1.9} aria-hidden className="bdx-v2l__chev" />
                  </button>
                  {on && <div className="bdx-v2l__fold-body">{body}</div>}
                </section>
              )
            })}
          </div>
        )}
      </div>
    )

  /* 5. Card grid: every section as a card, two to a row; the search above. */
  if (layout === 'grid')
    return (
      <div className="bdx-v2l bdx-v2l--grid">
        <div className="bdx-v2l__find bdx-v2l__find--top">{search}</div>
        <div className="bdx-v2l__grid">{query ? found : panes.map((p) => <div key={p.key} className="bdx-v2l__cell">{p.body}</div>)}</div>
      </div>
    )

  /* 1. Side list (as today). */
  return (
    <div className="bdx-v2d">
      <aside className="bdx-v2d__side">
        <SearchBox value={q} onChange={setQ} placeholder="Find a property" label="Find a property" block />
        <nav className="bdx-v2d__nav" aria-label="Sections">
          {panes.map(({ key, icon: Icon, title }) => (
            <button
              key={key}
              type="button"
              className={`bdx-v2d__item${!query && key === cur.key ? ' is-on' : ''}`}
              aria-current={!query && key === cur.key ? 'true' : undefined}
              onClick={() => {
                setAt(key)
                setQ('')
              }}
            >
              <Icon size={16} strokeWidth={1.9} aria-hidden />
              {title}
            </button>
          ))}
        </nav>
      </aside>
      <div className="bdx-v2d__panel">
        {query ? (
          hits.length ? (
            hits.map((h) => <SpecCard key={h.key} section={{ id: 'hardware', title: h.title, fields: h.fields }} icon={h.icon} device={device} />)
          ) : (
            <p className="bdx-v2d__none">No property matches “{q.trim()}”</p>
          )
        ) : (
          cur.body
        )}
      </div>
    </div>
  )
}

/* --- Overview ------------------------------------------------------------------------------------------------------- */

/** Overview's Device specifications: the name, the profile's key hardware fields, the serial. */
function overviewSpec(device: LiveDevice, sections: ProfileSection[]): ProfileField[] {
  const pick = (label: string) => sections.flatMap((s) => s.fields).find((f) => f.label === label)
  return [
    { label: 'Device name', value: device.name, tip: 'The name the device reports' },
    ...(['Manufacturer', 'Model', 'CPU', 'RAM', 'Operating system'] as const).map((l) => pick(l)).filter((f): f is ProfileField => !!f && f.value !== '' && f.value !== '—'),
    { label: 'Serial number', value: deviceFacts(device).serial, tip: 'The serial the device reports' },
  ]
}

function Overview({ device, sections }: { device: LiveDevice; sections: ProfileSection[] }) {
  const facts = deviceFacts(device)
  if (!device.enrolled) {
    return (
      <div className="bdx-empty">
        <Clock size={20} strokeWidth={1.8} aria-hidden />
        <div>
          <strong>Waiting for the device</strong>
          <p>Its profile fills in when the {device.type === 'agent' ? 'agent enrols' : device.type === 'mobile' ? 'app registers it' : 'user next signs in from it'}.</p>
        </div>
      </div>
    )
  }
  const pick = (label: string) => sections.flatMap((s) => s.fields).find((f) => f.label === label)
  const spec = overviewSpec(device, sections)
  return (
    <div className={`bdx-grid${facts.posture && HERO_V2 ? ' bdx-grid--one' : ''}`}>
      {facts.posture && HERO_V2 ? null : facts.posture ? (
        <section className="bdx-card" aria-labelledby="bdx-sec">
          <header className="bdx-card__head">
            <h2 id="bdx-sec">
              <ShieldCheck size={16} strokeWidth={1.9} aria-hidden />
              Security
            </h2>
          </header>
          <ul className="bdx-posture">
            <Posture ok={facts.posture.encrypted} icon={facts.posture.encrypted ? Lock : LockOpen} label="Disk encryption" value={facts.posture.encrypted ? 'On' : 'Off'} />
            <Posture ok icon={ShieldCheck} label="Secure hardware" value={facts.posture.secureHardware} />
            <Posture ok={facts.posture.screenLock} icon={Lock} label="Screen lock" value={facts.posture.screenLock ? 'Set' : 'Not set'} />
            {device.type === 'mobile' && <Posture ok={!facts.posture.jailbroken} icon={Smartphone} label={device.platform === 'ios' ? 'Jailbroken' : 'Rooted'} value={facts.posture.jailbroken ? 'Yes' : 'No'} />}
          </ul>
        </section>
      ) : (
        <section className="bdx-card" aria-labelledby="bdx-net">
          <header className="bdx-card__head">
            <h2 id="bdx-net">
              <Globe size={16} strokeWidth={1.9} aria-hidden />
              Where it signs in from
            </h2>
          </header>
          <dl className="bdx-spec">
            <SpecRow f={{ label: 'IP address', value: facts.ip, tip: 'The address of the last sign-in' }} device={device} />
            <SpecRow f={{ label: 'City', value: facts.city, tip: 'Where that address is' }} device={device} />
            {pick('ISP') && <SpecRow f={pick('ISP')!} device={device} />}
          </dl>
        </section>
      )}
      <SpecCard section={{ id: 'hardware', title: 'Device specifications', fields: spec }} icon={Info} device={device} />
    </div>
  )
}

/* --- The head (rollout `deviceHeroV2`). Read against the team's UEM device page (uem-data-discovery.vercel.app, 17 Dec
   2026), round 3 (owner, 17 Dec 2026: "hard to distinguish what is what … they don't want these cards … move the last
   check-in and location at the top, with icons … work on the top card only"): one card, the name and status, then
   every key fact as an icon, its label and its value, then who uses it. No strip of cells under it. ------------------ */

interface Fact {
  icon: LucideIcon
  label: string
  value: ReactNode
  tone?: 'bad'
}

function heroFacts(device: LiveDevice, auth: boolean): Fact[] {
  const facts = deviceFacts(device)
  const os = device.os.replace(/^Microsoft /, '')
  const id: Fact[] = device.deviceId ? [{ icon: Hash, label: 'Device ID', value: <CopyValue value={device.deviceId} label="Device ID" shown={`${device.deviceId.slice(0, 12)}…`} /> }] : []
  const seen: Fact = { icon: Clock, label: 'Last check-in', value: <LastSeen device={device} /> }
  const where: Fact[] = device.enrolled && facts.city !== '—' ? [{ icon: MapPin, label: 'Location', value: <span className="bdx-fact__pair">{facts.city}<CopyValue value={facts.ip} label="IP address" /></span> }] : []
  const reg: Fact = { icon: UserPlus, label: 'Registration', value: <Badge tone="neutral">{device.reg === 'Self' ? 'Self registered' : device.reg === 'Admin' ? 'By an admin' : 'CSV upload'}</Badge> }
  if (device.kind === 'browser')
    return [{ icon: Globe, label: 'Browser', value: device.browser ?? '—' }, { icon: Monitor, label: 'Operating system', value: os }, ...id, ...where, seen, reg]
  if (auth || device.kind === 'phone') {
    const sig = device.enrolled ? mobileSignals(device) : []
    const att = sig.find((x) => x.label === 'Attestation status')
    /* Its Overview (the mockup's Device specifications) has the model, OS, app version and Device ID. */
    return [
      ...(att ? [{ icon: ShieldCheck, label: 'Attestation', value: att.value, tone: att.tone === 'negative' ? ('bad' as const) : undefined }] : []),
      ...where,
      seen,
      reg,
    ]
  }
  /* Nothing the Overview's Device specifications already shows (owner, 17 Dec 2026: "whatever we have in overview,
     no need to show here"): no model or OS here. */
  /* No Agent version either (owner, 17 Dec 2026): the Overview's Registered by card has it. */
  return [
    ...id,
    ...(device.mac ? [{ icon: Network, label: 'MAC address', value: <CopyValue value={device.mac} label="MAC address" /> }] : []),
    ...where,
    seen,
    reg,
  ]
}

/* --- The head, as every IDP detail page draws it (rollout `deviceHeadIdp`; owner, 17 Dec 2026: "redo based on our
   IDP style, forget about the UEM one"): the way back, then the device's mark, name and status on one line with its
   actions against the right edge, as an application's or a zone's page. Under the name, the device's identifiers as
   chips, each with its copy button showing. No card and no facts grid. --- */
function DeviceHead({ device, auth, actions, onBack }: { device: LiveDevice; auth: boolean; actions: ReactNode; onBack: () => void }) {
  const deactivated = stateOf(device) === 'deactivated'
  const ids: { icon: LucideIcon; label: string; value: string; shown?: string; mono?: boolean }[] = [
    ...(device.deviceId ? [{ icon: Hash, label: 'Device ID', value: device.deviceId, shown: FULL_ID ? undefined : `${device.deviceId.slice(0, 12)}…` }] : []),
    ...(device.mac && !HEAD_NO_MAC ? [{ icon: Network, label: 'MAC address', value: device.mac }] : []),
    ...(singleUser(device, auth) ? [{ icon: User, label: 'User', value: usersOf(device)[0], mono: false }] : []),
  ]
  return (
    <>
      <button type="button" className="bz7__back" onClick={onBack}>
        <ArrowLeft size={14} strokeWidth={2} aria-hidden />
        All devices
      </button>
      <header className="bz7__pagehead bdx-head">
        <div className="bz7__namewrap">
          <div className="bz7__titleline bdx-head__line">
            <DeviceMark device={device} size={LIFECYCLE ? 44 : 32} />
            <h1>{device.name || 'Unnamed device'}</h1>
            {auth ? <AuthStatus device={device} /> : <DeviceStatus device={device} />}
            {deactivated && device.stateReason && <span className="bdx-state__why">{device.stateReason}</span>}
          </div>
          {ids.length > 0 && (
            <ul className={`bdx-head__ids${LIFECYCLE ? ' is-plain' : ''}${ROUND4 ? ' is-meta' : ROUND3 ? ' is-strong' : ''}`} aria-label="Identifiers">
              {ids.map(({ icon: Icon, label, value, shown, mono }) => (
                <li key={label} className="bdx-head__chip" title={label}>
                  {(!ROUND4 || HEAD_ICONS) && <Icon size={ROUND4 ? 14 : 13} strokeWidth={2} aria-hidden className="bdx-head__icon" />}
                  <span className="bdx-head__chiplabel">{label}</span>
                  <CopyValue value={value} label={label} shown={shown} mono={mono} />
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="bdx-head__act">{actions}</div>
      </header>
    </>
  )
}

function DeviceHero({ device, auth, onUsers }: { device: LiveDevice; auth: boolean; onUsers: () => void }) {
  const users = usersOf(device)
  const deactivated = stateOf(device) === 'deactivated'
  return (
    <section className="bdx-hero2" aria-label="Device">
      <div className="bdx-hero2__top">
        <DeviceMark device={device} size={56} />
        <div className="bdx-hero2__main">
          <div className="bdx-hero2__title">
            <h1>{device.name || 'Unnamed device'}</h1>
            {auth ? <AuthStatus device={device} /> : <DeviceStatus device={device} />}
            {deactivated && device.stateReason && <span className="bdx-state__why">{device.stateReason}</span>}
          </div>
          {!DEVICE_TRIM && (
          <div className="bdx-hero2__meta bdx-hero2__people">
            <span className="bdx-hero2__avatar" aria-hidden>
              <User size={16} strokeWidth={2} />
            </span>
            <span className="bdx-hero2__who">{device.email}</span>
            {/* The rest are a click away, on the Associated users tab (owner, 17 Dec 2026). */}
            {users.length > 1 && (
              <span>
                and{' '}
                <button type="button" className="bdev__link bdx-hero2__more" onClick={onUsers}>
                  {users.length - 1} more {users.length === 2 ? 'user' : 'users'}
                </button>
              </span>
            )}
          </div>
          )}
        </div>
      </div>
      {!FACTS_HIDDEN && (
        <dl className="bdx-facts2">
          {heroFacts(device, auth).map(({ icon: Icon, label, value, tone }) => (
            <div key={label} className="bdx-fact">
              <span className="bdx-fact__icon" aria-hidden>
                <Icon size={16} strokeWidth={1.9} />
              </span>
              <span className="bdx-fact__text">
                <dt>{label}</dt>
                <dd className={tone ? `is-${tone}` : undefined}>{value}</dd>
              </span>
            </div>
          ))}
        </dl>
      )}
    </section>
  )
}

/* --- How the device is registered and who uses it (rollout `deviceMethods`) -------------------------------------- */

/** A registration method's icon: the installed agent, the authenticator app on a phone, the browser. */
const METHOD_ICON: Record<ReturnType<typeof methodsOf>[number], LucideIcon> = { agent: Laptop, mobile: Smartphone, browser: Globe }
function MethodIcon({ method }: { method: ReturnType<typeof methodsOf>[number] }) {
  const Icon = METHOD_ICON[method]
  return <Icon size={15} strokeWidth={1.8} aria-hidden />
}

function Registration({ device, users: showUsers = true }: { device: LiveDevice; users?: boolean }) {
  const detail = (m: ReturnType<typeof methodsOf>[number]) =>
    m === 'agent' ? (
      <VersionPill version={device.agent} latest={LATEST_AGENT} />
    ) : m === 'mobile' ? (
      <VersionPill version={device.app ?? ''} latest={LATEST_APP} />
    ) : (
      <span>{(device.kind === 'browser' ? device.browser : device.agentless) ?? '—'}</span>
    )
  const users = usersOf(device)
  return (
    <div className="bdx-grid bdx-reg">
      <section className="bdx-card" aria-labelledby="bdx-reg-by">
        <header className="bdx-card__head">
          <h2 id="bdx-reg-by">
            <Fingerprint size={16} strokeWidth={1.9} aria-hidden />
            Registered by
          </h2>
        </header>
        <dl className="bdx-spec">
          {methodsOf(device).map((m) => (
            <div key={m} className="bdx-spec__row">
              <dt>
                {/* Every other row leads with an icon; these line up with them (rollout `devicePageIndexOnly`). */}
                {INDEX_ONLY && <MethodIcon method={m} />}
                {METHOD_LABEL[m]}
              </dt>
              <dd>{detail(m)}</dd>
            </div>
          ))}
        </dl>
      </section>
      {showUsers && (
      <section className="bdx-card" aria-labelledby="bdx-users">
        <header className="bdx-card__head">
          <h2 id="bdx-users">
            <Users size={16} strokeWidth={1.9} aria-hidden />
            Users
          </h2>
        </header>
        <dl className="bdx-spec">
          {users.map((u, i) => (
            <div key={u} className="bdx-spec__row">
              <dt>{i === 0 ? 'Registered it' : 'Shares it'}</dt>
              <dd>
                <CopyValue value={u} label="User identifier" mono={false} />
              </dd>
            </div>
          ))}
        </dl>
      </section>
      )}
    </div>
  )
}

/* --- An authenticator device (rollout `authDevicePage`; the team's Device details mockup, 16 Dec 2026) ---------- */


function Line({ label, tip, children }: { label: string; tip?: string; children: ReactNode }) {
  const Icon = FIELD_ICON[label] ?? Info
  return (
    <div className="bdx-spec__row">
      <dt>
        <Icon size={15} strokeWidth={1.8} aria-hidden />
        {label}
        {tip && <TipDot text={tip} label={`About ${label}`} />}
      </dt>
      <dd>{children}</dd>
    </div>
  )
}

function AuthOverview({ device }: { device: LiveDevice }) {
  return (
    <div className="bdx-grid">
      <AuthSpecCard device={device} />
      <AuthSignalsCard device={device} />
    </div>
  )
}

function AuthSpecCard({ device }: { device: LiveDevice }) {
  const facts = deviceFacts(device)
  const deactivated = stateOf(device) === 'deactivated'
  const [, version] = device.os.match(/^\S+\s+(.+)$/) ?? []
  return (
    <section className="bdx-card" aria-labelledby="bdx-auth-spec">
      <header className="bdx-card__head">
        <h2 id="bdx-auth-spec">
          <Info size={16} strokeWidth={1.9} aria-hidden />
          Device specifications
        </h2>
      </header>
      <dl className="bdx-spec">
        {/* The head has the Device ID in full; the one view says it once (rollout `devicePageIndexOnly`). */}
        {!INDEX_ONLY && (
          <Line label="Device ID">
            <CopyValue value={device.deviceId} label="Device ID" shown={`${device.deviceId.slice(0, 18)}…`} />
          </Line>
        )}
        <Line label="Platform">{device.platform === 'ios' ? 'iOS' : 'Android'}</Line>
        <Line label="Manufacturer">
          <Maker name={facts.maker} />
        </Line>
        <Line label="Model">{device.model ?? '—'}</Line>
        <Line label="OS version">{version ?? device.os}</Line>
        <Line label="App version">
          <VersionPill version={device.app ?? ''} latest={LATEST_APP} />
        </Line>
        {!DEVICE_TRIM && (
        <Line label="Status">
          <span className="bdx-state">
            <AuthStatus device={device} />
            {deactivated && device.stateReason && <span className="bdx-state__why">Reason: {device.stateReason}</span>}
          </span>
        </Line>
        )}
        <Line label="Enrolled at">
          <DateTime value={enrolledAt(device, 0)} />
        </Line>
        <Line label="Last seen">
          <LastSeen device={device} />
        </Line>
      </dl>
    </section>
  )
}

function AuthSignalsCard({ device }: { device: LiveDevice }) {
  const deactivated = stateOf(device) === 'deactivated'
  return (
    <section className="bdx-card" aria-labelledby="bdx-auth-sig">
      <header className="bdx-card__head">
        <h2 id="bdx-auth-sig">
          <Activity size={16} strokeWidth={1.9} aria-hidden />
          Security signals
        </h2>
      </header>
      {deactivated ? (
        <p className="bdx-card__empty">No signals from a deactivated device</p>
      ) : (
        <dl className="bdx-spec">
          {mobileSignals(device).map((sig) => (
            <Line key={sig.label} label={sig.label} tip={sig.tip}>
              {sig.tone ? <Badge tone={sig.tone}>{sig.value}</Badge> : <DateTime value={sig.value} />}
            </Line>
          ))}
        </dl>
      )}
    </section>
  )
}

function AssociatedUsers({ device }: { device: LiveDevice }) {
  return (
    <section className="bdx-card" aria-label="Associated users">
      <DeviceUserList device={device} />
    </section>
  )
}

function Posture({ ok, icon: Icon, label, value }: { ok: boolean; icon: LucideIcon; label: string; value: string }) {
  return (
    <li className={`bdx-posture__row${ok ? '' : ' is-off'}`}>
      <span className="bdx-posture__icon" aria-hidden>
        <Icon size={16} strokeWidth={1.9} />
      </span>
      <span className="bdx-posture__label">{label}</span>
      <Badge tone={ok ? 'positive' : 'negative'}>{value}</Badge>
    </li>
  )
}

/* --- A section as a spec list (Windows Settings › About: one row each, Copy for the whole card) --------------------- */

const SECTION_ICON: Record<ProfileSection['id'], LucideIcon> = { hardware: Cpu, software: Monitor, network: Globe, location: MapPin }

function SpecCard({ section, icon, device }: { section: ProfileSection; icon?: LucideIcon; device: LiveDevice }) {
  const { showToast } = useBrand()
  const Icon = icon ?? SECTION_ICON[section.id]
  const copyAll = () => {
    const text = section.fields.map((f) => `${f.label}: ${f.value}`).join('\n')
    if (!navigator.clipboard) return showToast('Couldn’t copy')
    navigator.clipboard.writeText(text).then(() => showToast(`${section.title} copied`), () => showToast('Couldn’t copy'))
  }
  const id = `bdx-${section.title.replace(/\W+/g, '-').toLowerCase()}`
  return (
    <section className="bdx-card" aria-labelledby={id}>
      <header className="bdx-card__head">
        <h2 id={id}>
          <Icon size={16} strokeWidth={1.9} aria-hidden />
          {section.title}
        </h2>
        <Button variant="ghost" size="sm" icon={Copy} onClick={copyAll}>
          Copy
        </Button>
      </header>
      <dl className="bdx-spec">
        {section.fields.map((f) => (
          <SpecRow key={f.label} f={f} device={device} />
        ))}
      </dl>
    </section>
  )
}

function SpecRow({ f, device }: { f: ProfileField; device: LiveDevice }) {
  const Icon = FIELD_ICON[f.label] ?? Info
  return (
    <div className="bdx-spec__row">
      <dt>
        <Icon size={15} strokeWidth={1.8} aria-hidden />
        {f.label}
        <TipDot text={f.tip} label={`About ${f.label}`} />
      </dt>
      <dd>
        <Value f={f} device={device} />
      </dd>
    </div>
  )
}

/* --- The device's picture: a freely licensed photo where there is one (device-photos.ts), credited under it as its
   licence asks; the drawn device otherwise. ----------------------------------------------------------------------- */

function DeviceHeroArt({ device, maker }: { device: LiveDevice; maker: string }) {
  const photo = devicePhoto(device)
  /* Official picture first; if its file isn't on disk (a checkout without the local-only folder), the Commons one. */
  const [failed, setFailed] = useState<string | null>(null)
  if (!photo)
    return (
      <span className="bdx-hero__art">
        <DeviceArt device={device} maker={maker} />
      </span>
    )
  const official = photo.official && failed !== photo.official ? photo.official : null
  const alt = `${maker} ${device.model ?? ''}`.trim()
  return (
    <figure className="bdx-hero__figure">
      <span className={`bdx-hero__art bdx-hero__art--photo${official || photo.cut ? ' is-cut' : ''}`}>
        <img key={official ?? photo.src} src={official ?? photo.src} alt={alt} title={official ? `Picture: ${photo.officialFrom}` : undefined} onError={official ? () => setFailed(official) : undefined} />
      </span>
      {!official && (
        <figcaption className="bdx-hero__credit">
          <a href={photo.page} target="_blank" rel="noreferrer" title={`Photo by ${photo.author}, ${photo.license}, Wikimedia Commons`}>
            {photo.author} · {photo.license}
          </a>
        </figcaption>
      )}
    </figure>
  )
}

/* --- Each value in the form that reads fastest (owner, 14 Dec 2026: "make each row beautiful … wherever you can add
   pills or text or icons … easy to read, go through, recognise"). Yes/no as pills, the OS and browser with their
   marks, the maker with its logo, lists as chips, identifiers copyable, plain text otherwise. ------------------------ */

const BROWSER_MARK: Record<string, Brand> = { Chrome: 'chrome', Edge: 'edge', Firefox: 'firefox', Safari: 'safari' }
const LANGUAGE = typeof Intl !== 'undefined' && 'DisplayNames' in Intl ? new Intl.DisplayNames(['en'], { type: 'language' }) : null

function Chips({ items }: { items: string[] }) {
  return (
    <span className="bdx-chips">
      {items.map((x) => (
        <span key={x} className="bdx-chip">
          {x}
        </span>
      ))}
    </span>
  )
}

function Value({ f, device }: { f: ProfileField; device: LiveDevice }) {
  const v = f.value
  if (!v || v === '—') return <span className="bdx-copy__none">—</span>
  if (f.label === 'Canvas print' && v.startsWith('Captured')) {
    const hash = v.split('·').pop()?.trim() ?? ''
    return (
      <span className="bdx-val">
        <Badge tone="positive" icon={Check}>
          Captured
        </Badge>
        <CopyValue value={hash} label="Canvas print" />
      </span>
    )
  }
  if (COPYABLE.has(f.label)) return <CopyValue value={v} label={f.label} />
  if (v === 'true' || v === 'false')
    return (
      <Badge tone={v === 'true' ? 'positive' : 'neutral'} icon={v === 'true' ? Check : Minus}>
        {v === 'true' ? 'Yes' : 'No'}
      </Badge>
    )
  switch (f.label) {
    case 'Manufacturer':
      return <Maker name={v} />
    case 'Operating system':
      return (
        <span className="bdx-val">
          <PlatformMark platform={device.platform} size={15} />
          {v.replace(/^Microsoft /, '')}
        </span>
      )
    case 'Browser type': {
      const brand = BROWSER_MARK[v.split(' ')[0]]
      return (
        <span className="bdx-val">
          {brand && <BrandMark brand={brand} size={16} />}
          {v}
        </span>
      )
    }
    case 'Browser plugins':
      return <Chips items={v.split(/,\s*/)} />
    case 'Screen print': {
      const m = v.match(/Current resolution: (\S+), available resolution: (\S+), colou?r depth: (\d+)/)
      return m ? <Chips items={[`Screen ${m[1].replace('x', '×')}`, `Usable ${m[2].replace('x', '×')}`, `${m[3]}-bit colour`]} /> : <>{v}</>
    }
    case 'Browser language':
      return (
        <span className="bdx-val">
          <span className="bdx-chip bdx-chip--code">{v}</span>
          {LANGUAGE?.of(v) ?? ''}
        </span>
      )
    case 'Device type':
    case 'Connection type':
    case 'RAM':
      return <span className="bdx-chip">{v}</span>
    case 'Proxy or VPN':
      return <Badge tone={/yes|detected/i.test(v) ? 'notice' : 'neutral'}>{v}</Badge>
    case 'Country code':
    case 'Continent code':
    case 'Region code':
    case 'Postal code':
      return <span className="bdx-chip bdx-chip--code">{v}</span>
    case 'Latitude':
    case 'Longitude':
      return <span className="badm__mono">{v}</span>
    default:
      return <>{v}</>
  }
}

/* --- Sign-ins: this device's rows from Device user audit -------------------------------------------------------------- */

const DECISION_TONE = { Permit: 'positive', 'Challenge with register': 'notice', Deny: 'negative' } as const

function SignIns({ device, onAudit }: { device: LiveDevice; onAudit: () => void }) {
  const rows = liveUserAudits.use().filter((r) => r.email === device.email && (!device.mac || r.mac === device.mac))
  if (rows.length === 0) {
    return (
      <div className="bdx-empty">
        <ScrollText size={20} strokeWidth={1.8} aria-hidden />
        <div>
          <strong>No sign-ins yet</strong>
          <p>Registrations and sign-ins from this device show here.</p>
        </div>
      </div>
    )
  }
  return (
    <section className="bdx-card" aria-label="Sign-ins">
      <header className="bdx-card__head">
        <h2>
          <ScrollText size={16} strokeWidth={1.9} aria-hidden />
          Recent sign-ins
        </h2>
        <Button variant="link" size="sm" onClick={onAudit}>
          Open in Reports
        </Button>
      </header>
      <table className="bdx-table">
        <thead>
          <tr>
            <th scope="col">Event</th>
            <th scope="col">Application</th>
            <th scope="col">Location</th>
            <th scope="col">Profile match</th>
            <th scope="col">Decision</th>
            <th scope="col">Time</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>{r.event}</td>
              <td>{r.app}</td>
              <td>{r.location}</td>
              <td>{r.compared ? `${matchRate(r)}%` : 'N/A'}</td>
              <td>{r.decision ? <Badge tone={DECISION_TONE[r.decision]}>{r.decision}</Badge> : '—'}</td>
              <td className="bdx-table__muted">
                <DateTime value={r.at} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
