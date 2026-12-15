import { useState } from 'react'
import {
  Building2,
  Check,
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
  Trash2,
  Wifi,
  type LucideIcon,
} from 'lucide-react'

import { Badge, Button, Tabs, TipDot } from '../kit'
import { PageHead } from '../Shell'
import { useBrand } from '../store'
import { devicePhoto } from './device-photos'
import { CopyValue, DateTime, DeviceArt, DeviceStatus, LastSeen, Maker, VersionPill } from './device-parts'
import { BrandMark, type Brand } from '../logos/BrandMark'
import { PlatformMark } from '../logos/PlatformMark'
import {
  deviceFacts,
  deviceProfile,
  LATEST_AGENT,
  LATEST_APP,
  liveUserAudits,
  matchRate,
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

type PageTab = 'overview' | 'hardware' | 'software' | 'network' | 'signins'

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

export function DevicePage({ device, onBack, onAudit, onDelete }: {
  device: LiveDevice
  onBack: () => void
  onAudit: (which: 'user' | 'agent') => void
  onDelete: () => void
}) {
  const [tab, setTab] = useState<PageTab>('overview')
  const facts = deviceFacts(device)
  const sections = device.enrolled ? deviceProfile(device) : []
  const section = (id: ProfileSection['id']) => sections.find((s) => s.id === id)
  const tabs: { value: PageTab; label: string }[] = [
    { value: 'overview', label: 'Overview' },
    ...(section('hardware') ? [{ value: 'hardware' as const, label: 'Hardware' }] : []),
    ...(section('software') ? [{ value: 'software' as const, label: 'Software' }] : []),
    ...(section('network') ? [{ value: 'network' as const, label: 'Network and location' }] : []),
    { value: 'signins', label: 'Sign-ins' },
  ]
  const agent = device.type === 'agent'
  const mobile = device.type === 'mobile'

  return (
    <div className="bpage bdx">
      <PageHead title={device.name} crumb={{ label: 'All devices', onClick: onBack }} />

      <section className="bdx-hero" aria-label="Device">
        <DeviceHeroArt device={device} maker={facts.maker} />
        <div className="bdx-hero__main">
          <div className="bdx-hero__line">
            <DeviceStatus device={device} />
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
        </div>
        <div className="bdx-hero__act">
          <Button variant="secondary" size="sm" icon={ScrollText} onClick={() => onAudit('user')}>
            User audit
          </Button>
          {agent && (
            <Button variant="secondary" size="sm" icon={ScrollText} onClick={() => onAudit('agent')}>
              Agent audit
            </Button>
          )}
          <Button variant="secondary" size="sm" icon={Trash2} onClick={onDelete}>
            Delete
          </Button>
        </div>
      </section>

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

      <Tabs className="bx-tabs--line bdx__tabs" name={device.name} value={tab} onChange={setTab} options={tabs} />

      {tab === 'overview' && <Overview device={device} sections={sections} />}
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
    </div>
  )
}

/* --- Overview ------------------------------------------------------------------------------------------------------- */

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
  const spec: ProfileField[] = [
    { label: 'Device name', value: device.name, tip: 'The name the device reports' },
    ...(['Manufacturer', 'Model', 'CPU', 'RAM', 'Operating system'] as const).map((l) => pick(l)).filter((f): f is ProfileField => !!f && f.value !== '' && f.value !== '—'),
    { label: 'Serial number', value: facts.serial, tip: 'The serial the device reports' },
  ]
  return (
    <div className="bdx-grid">
      {facts.posture ? (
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
