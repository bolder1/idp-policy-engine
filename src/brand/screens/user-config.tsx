import { useEffect, useId, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react'
import { ArrowLeft, ArrowUpRight, BookOpen, Check, Copy, Fingerprint, Grid3x3, Grip, Headset, TabletSmartphone, Monitor, Pencil, Plus, QrCode, ScanFace, Settings, Settings2, ShieldCheck, Smartphone, Trash2, Usb, X, type LucideIcon } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { shows } from '../rollout'

import { Badge, Button, Callout, Drawer, IconButton, Note, RowMenu, TipDot, Toggle, type MenuItem } from '../kit'
import { EmptyState } from '../empty'
import { USER_WORDS } from '../toggle-words'
import { Picker } from '../picker'
import { Dropdown } from '../setting-field'
import { useBrand } from '../store'
import { SHEET_FIXES, type AuthMethod } from '../methods'
import { cantSendNote } from './auth-panel'
import {
  GRID_SHAPE,
  SECURITY_QUESTIONS,
  gridNumbers,
  type GridShape,
  enrolIssue,
  PROFILE,
  PROFILE_LABEL,
  enrolShapeFor,
  isEmail,
  isPhone,
  profileFieldsFor,
  questionPlan,
  type EnrolShape,
  type ProfileField,
} from '../user-methods'
import { MethodIcon } from './recovery'
import { methodLinks, methodProviders } from '../method-guides'
import { PlatformMark } from '../logos/PlatformMark'

/* -----------------------------------------------------------------------------
   A method, from the person's side.

   The same card as the admin's, deliberately — same tile, same name row, same
   corner for the controls — because it is the same object and an admin who has
   just enabled something should recognise what the person is looking at. Three
   things differ, and each of them is a difference in what the control MEANS
   rather than in how it looks:

   · The badge says `Configured`, not "needs setup". On the admin side that
     chip is about the tenant's connection to a provider; here it is about
     whether this person has enrolled. Both can be true independently, which is
     why they are two different words rather than one shared one.
   · The toggle sets the ACTIVE method rather than enabling one. There is one
     active method at a time, so switching a method on switches the previous one
     off — see `onActivate`.
   · Edit opens the form INSIDE the card, and only one card is open at a time.
     That is measured, not chosen: the live end-user page expands the card in
     place rather than opening a dialog, and it is the better answer here for
     the reason it usually is — the form is three fields, and a dialog for three
     fields costs you the list you were reading.

   The form's working copy is held by the page, not by the form: opening another
   card, closing the panel or leaving the page all go through the one leave
   guard, which has to be able to see what was typed and save it.
   -------------------------------------------------------------------------- */

/* The apps a person installs and registers, as the live end-user page words them (read 7 Oct 2026):
   which stores it offers, whether it gives a secret to type instead of the QR, and whether a passcode is typed back. */
const APP_FLOW: Record<string, { app: string; stores: string[]; secret: boolean }> = {
  'google-auth': { app: 'Google Authenticator', stores: ['Android', 'iOS'], secret: true },
  'ms-auth': { app: 'Microsoft Authenticator', stores: ['Android', 'iOS'], secret: true },
  authy: { app: 'Authy Authenticator', stores: ['Android', 'iOS'], secret: true },
  'mo-otp': { app: 'miniOrange Authenticator', stores: ['Android', 'iOS', 'Windows'], secret: false },
  'mo-qr': { app: 'miniOrange Authenticator', stores: ['Android', 'iOS', 'Windows'], secret: false },
  'mo-push': { app: 'miniOrange Authenticator', stores: ['Android', 'iOS', 'Windows'], secret: false },
}
/* Not a real secret: the prototype enrols nothing. */
const DUMMY_SECRET = 'KJ2F 6W3Q 9HDM 4XPB'
const tokenName = (id: string) => (id === 'yubikey' ? 'Yubikey' : 'token')
const PASSKEY_GROUPS = [
  {
    title: 'Platform authenticators',
    blurb: 'Built-in authenticators on a device (phone, laptop, or tablet) that create and use passkeys locally. User verification is done with biometrics or a device PIN.',
    options: ['Fingerprint recognition', 'Face recognition', 'Device PIN'],
  },
  {
    title: 'Cross-platform authenticators',
    blurb: 'External authenticators such as USB, NFC, or Bluetooth security keys that store passkeys on the hardware itself. Authentication requires user presence, such as a touch, button press, or PIN.',
    options: ['Security key', 'Phone / tablet'],
  },
]
/** Design only (rollout `passkeyTiles`): the authenticators drawn as icon tiles to read, not buttons to pick, under the
    live console's own headings and words. */
const PASSKEY_TILES: boolean = shows('passkeyTiles')
/** Design only (rollout `gridNote`): Grid Pattern's reminder is a Note, in the live console's words. */
const GRID_NOTE: boolean = shows('gridNote')
/** Design only (rollout `userMethodGuides`): each card's live links (Setup guide, Contact us) on the card itself, and
    the store buttons wearing the platform's own mark. method-guides.ts. */
const METHOD_GUIDES: boolean = shows('userMethodGuides')
/** Design only (rollout `methodLinksAdmin`): the links are the admin's, so they leave the person's page for the admin's. */
const LINKS_ADMIN: boolean = shows('methodLinksAdmin')
const STORE_MARK = { Android: 'android', iOS: 'ios', Windows: 'windows' } as const
const PASSKEY_ICON: Record<string, LucideIcon> = {
  'Fingerprint recognition': Fingerprint,
  'Face recognition': ScanFace,
  'Device PIN': Grid3x3,
  'Security key': Usb,
  'Phone / tablet': Smartphone,
}

/* Add device, in the card (rollout `passkeyTiles`): the live console's Add Device dialog — its four steps, its note, Device
   name and Device type, Cancel and Proceed — drawn in place, because setup stays in the panel, not in a pop-up. */
/* The devices added this session, kept outside the card so they stay when it closes and opens again. */
type PasskeyDevice = { id: number; name: string; type: string }
let passkeyDevices: readonly PasskeyDevice[] = []
let nextDevice = 1
const deviceSubs = new Set<() => void>()
function setPasskeyDevices(next: readonly PasskeyDevice[]) {
  passkeyDevices = next
  for (const f of deviceSubs) f()
}
function usePasskeyDevices(): readonly PasskeyDevice[] {
  return useSyncExternalStore(
    (f) => {
      deviceSubs.add(f)
      return () => deviceSubs.delete(f)
    },
    () => passkeyDevices,
    () => passkeyDevices,
  )
}
const PASSKEY_TYPES = ['Platform (Windows Hello, built-in fingerprint or face)', 'Cross-platform (security key, phone or tablet)']
/** The add page's authenticator groups and the product's field look (rollout.ts passkeyAddLook). */
const ADD_LOOK: boolean = shows('passkeyAddLook')
/* The live console's two kinds of authenticator, each with what it is and the devices that count as one. */
const AUTHENTICATOR_GROUPS: { title: string; blurb: string; kinds: { icon: LucideIcon; name: string }[] }[] = [
  {
    title: 'Platform authenticators',
    blurb: 'Built into a phone, laptop or tablet, which creates and uses the passkey itself. The user confirms with biometrics or the device PIN.',
    kinds: [
      { icon: Fingerprint, name: 'Fingerprint recognition' },
      { icon: ScanFace, name: 'Face recognition' },
      { icon: Grip, name: 'Device PIN' },
    ],
  },
  {
    title: 'Cross-platform authenticators',
    blurb: 'A USB, NFC or Bluetooth security key that keeps the passkey on the hardware. The user touches it, presses its button or enters its PIN.',
    kinds: [
      { icon: Usb, name: 'Security key' },
      { icon: TabletSmartphone, name: 'Phone or tablet' },
    ],
  },
]

function AuthenticatorGroups() {
  return (
    <div className="bmu__authgroups">
      {AUTHENTICATOR_GROUPS.map((g) => (
        <section key={g.title} className="bmu__authgroup">
          <h4 className="bmu__authtitle">{g.title}</h4>
          <p className="bmu__authblurb">{g.blurb}</p>
          <ul className="bmu__authkinds">
            {g.kinds.map(({ icon: Icon, name }) => (
              <li key={name} className="bmu__authkind">
                <span className="bmu__authicon" aria-hidden>
                  <Icon size={20} strokeWidth={1.8} />
                </span>
                {name}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
function PasskeyEnrol({ draft, onDraft, onCancel, onSave, bare }: { draft: Record<string, string>; onDraft: (k: string, v: string) => void; onCancel: () => void; onSave: () => void; bare: boolean }) {
  const [adding, setAdding] = useState(false)
  const [tried, setTried] = useState(false)
  const uid = useId()
  const name = (draft.deviceName ?? '').trim()
  const nameError = tried && !name ? 'Enter a device name.' : null
  const devices = usePasskeyDevices()
  if (!adding) {
    return (
      <>
        {PASSKEY_GROUPS.map((g) => (
          /* What each kind covers, to read: the live console shows these, nobody picks one (owner, 10 Dec 2026). */
          <section key={g.title} className="bmu__pkgroup is-tiles">
            <h4>{g.title}</h4>
            <p className="bmu__hint">{g.blurb}</p>
            <ul className="bmu__pktiles" aria-label={g.title}>
              {g.options.map((o) => {
                const Icon = PASSKEY_ICON[o] ?? Fingerprint
                return (
                  <li key={o} className="bmu__pktile">
                    <span className="bmu__pkicon" aria-hidden>
                      <Icon size={22} strokeWidth={1.8} />
                    </span>
                    {o}
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
        {/* After a device is added: the list, as the live console shows it under the tiles (owner, 10 Dec 2026). */}
        {devices.length > 0 && (
          <table className="bmu__pktable">
            <thead>
              <tr>
                <th scope="col">Device name</th>
                <th scope="col">Device type</th>
                <th scope="col" className="is-end">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {devices.map((d) => (
                <tr key={d.id}>
                  <td>{d.name}</td>
                  <td>{d.type.startsWith('Cross') ? 'Cross-platform' : 'Platform'}</td>
                  <td className="is-end">
                    <IconButton icon={Trash2} label={`Remove ${d.name}`} size="sm" onClick={() => setPasskeyDevices(passkeyDevices.filter((x) => x.id !== d.id))} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {!bare && (
          <div className="bmu__foot">
            {devices.length > 0 ? (
              <Button variant="ghost" size="sm" onClick={onSave}>
                Done
              </Button>
            ) : (
              <Button variant="ghost" size="sm" onClick={onCancel}>
                Cancel
              </Button>
            )}
            <Button
              variant="brand"
              size="sm"
              onClick={() => {
                if (!draft.device) onDraft('device', PASSKEY_TYPES[0])
                onDraft('deviceName', '')
                setTried(false)
                setAdding(true)
              }}
            >
              Add device
            </Button>
          </div>
        )}
      </>
    )
  }
  return (
    <div className="bmu__pkadd">
      <h4>Add device</h4>
      <Steps>
        <Step n={1} title="You will be asked to register a security key or a biometric authenticator (Windows Hello, Touch ID, Face ID)." />
        <Step n={2} title="To use an external authenticator, insert your security key (FIDO2 token) into a USB port." />
        <Step n={3} title="Enter a device name and choose the device type." />
        <Step n={4} title="Select Proceed." />
      </Steps>
      <Note title="Sign in from the branded URL" as="h4">
        To add a device, sign in using the branded URL. Cross-platform authenticators cannot be used as passkeys, but they can be used as a 2FA.
      </Note>
      {ADD_LOOK && <AuthenticatorGroups />}
      <div className={`bmu__pkaddrow${ADD_LOOK ? ' is-product' : ''}`}>
        <label className="bmu__field">
          <span>Device name</span>
          <input
            className={ADD_LOOK ? 'bmu__pkinput' : undefined}
            value={draft.deviceName ?? ''}
            aria-invalid={!!nameError}
            aria-describedby={nameError ? `${uid}-err` : undefined}
            onChange={(e) => onDraft('deviceName', e.target.value)}
          />
          {nameError && (
            <p id={`${uid}-err`} className="bmu__error">
              {nameError}
            </p>
          )}
        </label>
        <div className="bmu__field">
          <span>Device type</span>
          {ADD_LOOK ? (
            <Dropdown label="Device type" value={draft.device || PASSKEY_TYPES[0]} options={PASSKEY_TYPES} onChange={(v) => onDraft('device', v)} />
          ) : (
            <Picker label="Device type" width="fill" value={draft.device || PASSKEY_TYPES[0]} options={PASSKEY_TYPES.map((t) => ({ value: t, label: t }))} onChange={(v) => onDraft('device', v)} />
          )}
        </div>
      </div>
      <div className="bmu__foot">
        <Button variant="ghost" size="sm" onClick={() => setAdding(false)}>
          Cancel
        </Button>
        <Button
          variant="brand"
          size="sm"
          onClick={() => {
            setTried(true)
            if (!name) return
            setPasskeyDevices([...passkeyDevices, { id: nextDevice++, name, type: draft.device || PASSKEY_TYPES[0] }])
            setAdding(false)
          }}
        >
          Proceed
        </Button>
      </div>
    </div>
  )
}

/* Passkeys on the CAC Card pattern (rollout `passkeySlider`, Design only; owner, 10 Dec 2026: "in CAC card ... first we
   have an option to configure, on click it changes the slide ... on Add click a new form, the user fills the form and
   hits Save, and a list appears with the added devices ... and they can come back"). Configure (or the gear, once set up)
   slides a Passkeys panel over the methods, as CA chains slides over the CAC card: the passkeys first, Add passkey
   opens the console's Add device form as the panel's second page, Proceed lands back on the list with the new row; Rename
   and Remove in each row's ⋯ menu, what the last action did said at the top of the list with Undo. */
const PASSKEY_SLIDER: boolean = shows('passkeySlider')
const isCross = (type: string) => type.startsWith('Cross')
const PASSKEY_MENU: MenuItem[] = [
  { id: 'rename', label: 'Rename', icon: Pencil },
  { id: 'remove', label: 'Remove', icon: Trash2, danger: true },
]
const PAGE_EASE: [number, number, number, number] = [0.2, 0, 0, 1]

function PasskeyDrawer({
  draft,
  onDraft,
  onCancel,
  onSave,
}: {
  draft: Record<string, string>
  onDraft: (k: string, v: string) => void
  /** Closed with no passkey: nothing set up. */
  onCancel: () => void
  /** Closed with passkeys: the method is set up. */
  onSave: () => void
}) {
  const devices = usePasskeyDevices()
  const [page, setPage] = useState<'list' | 'add'>('list')
  const [tried, setTried] = useState(false)
  const [said, setSaid] = useState<{ id: number; text: string; undo?: () => void } | null>(null)
  const [fresh, setFresh] = useState<ReadonlySet<number>>(new Set())
  const [renaming, setRenaming] = useState<{ id: number; value: string } | null>(null)
  const saidSeq = useRef(0)
  const uid = useId()
  const reduce = useReducedMotion()
  const say = (text: string, undo?: () => void) => setSaid({ id: ++saidSeq.current, text, undo })
  const name = (draft.deviceName ?? '').trim()
  /* As the console's form: no device type until one is picked ("Select Device Type"). */
  const type = draft.device ?? ''
  const taken = devices.some((d) => d.name.toLowerCase() === name.toLowerCase())
  const nameError = !tried ? null : !name ? 'Enter a device name.' : taken ? 'You already have a passkey with this name.' : null
  const typeError = tried && !type ? 'Choose a device type.' : null

  const close = () => (devices.length > 0 ? onSave() : onCancel())
  const toAdd = () => {
    onDraft('device', '')
    onDraft('deviceName', '')
    setTried(false)
    setSaid(null)
    setRenaming(null)
    setPage('add')
  }
  const back = () => setPage('list')
  const save = () => {
    setTried(true)
    if (!name || taken || !type) return
    const d = { id: nextDevice++, name, type }
    setPasskeyDevices([...passkeyDevices, d])
    setFresh(new Set([d.id]))
    say(`Added ${d.name}`, () => {
      setPasskeyDevices(passkeyDevices.filter((x) => x.id !== d.id))
      setSaid(null)
    })
    setPage('list')
  }
  const onMenu = (d: PasskeyDevice, id: string) => {
    if (id === 'rename') {
      setRenaming({ id: d.id, value: d.name })
      return
    }
    const at = passkeyDevices.findIndex((x) => x.id === d.id)
    setPasskeyDevices(passkeyDevices.filter((x) => x.id !== d.id))
    setRenaming(null)
    say(`Removed ${d.name}`, () => {
      const next = [...passkeyDevices]
      next.splice(Math.min(at, next.length), 0, d)
      setPasskeyDevices(next)
      setSaid(null)
    })
  }
  const saveRename = () => {
    if (!renaming) return
    const value = renaming.value.trim()
    const before = passkeyDevices.find((x) => x.id === renaming.id)
    if (value && before && value !== before.name) {
      setPasskeyDevices(passkeyDevices.map((x) => (x.id === renaming.id ? { ...x, name: value } : x)))
      say(`Renamed ${before.name} to ${value}`, () => {
        setPasskeyDevices(passkeyDevices.map((x) => (x.id === before.id ? { ...x, name: before.name } : x)))
        setSaid(null)
      })
    }
    setRenaming(null)
  }

  /* The two pages slide as the CA chains slider's do. */
  const slide = {
    initial: reduce ? false : { opacity: 0, x: page === 'add' ? 24 : -24 },
    animate: { opacity: 1, x: 0 },
    transition: { duration: reduce ? 0 : 0.2, ease: PAGE_EASE },
  }

  const head =
    page === 'list' ? (
      <motion.div key="list" className="bm8__cahead" {...slide}>
        <div className="bm8__catitle">
          <h2>Passkeys</h2>
        </div>
        {devices.length > 0 && (
          <span className="bm8__caaddbtn">
            <Button variant="secondary" size="sm" icon={Plus} onClick={toAdd}>
              Add passkey
            </Button>
          </span>
        )}
      </motion.div>
    ) : (
      <motion.div key="add" className="bm8__dwstack" {...slide}>
        <button type="button" className="bm8__back" onClick={back}>
          <ArrowLeft size={14} strokeWidth={2} aria-hidden />
          Passkeys
        </button>
        <div className="bm8__caaddhead">
          <h2>Add passkey</h2>
        </div>
      </motion.div>
    )

  const list =
    devices.length === 0 ? (
      <EmptyState
        compact
        icon={Fingerprint}
        title="No passkeys yet"
        blurb="Add this device or a security key to sign in without a password."
        action={
          /* Secondary, so Done stays the one orange. */
          <Button variant="secondary" icon={Plus} onClick={toAdd}>
            Add passkey
          </Button>
        }
      />
    ) : (
      <ul className="bm8__calist bmu__pklist" aria-label="Your passkeys">
        {devices.map((d) => {
          const KindIcon = isCross(d.type) ? Usb : Fingerprint
          const editing = renaming?.id === d.id
          return (
            <li key={d.id} className={`bm8__carow${fresh.has(d.id) ? ' is-fresh' : ''}`}>
              <span className="bm8__catile" aria-hidden>
                <KindIcon size={16} strokeWidth={1.8} />
              </span>
              <div className="bm8__camain">
                {editing ? (
                  <input
                    className="bmu__pkrename"
                    aria-label={`New name for ${d.name}`}
                    autoFocus
                    value={renaming.value}
                    onChange={(e) => setRenaming({ id: d.id, value: e.target.value })}
                    onBlur={saveRename}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') saveRename()
                      if (e.key === 'Escape') setRenaming(null)
                    }}
                  />
                ) : (
                  <div className="bm8__catop">
                    <span className="bm8__caname" title={d.name}>
                      {d.name}
                    </span>
                    <span className="bm8__cadate">{isCross(d.type) ? 'Cross-platform' : 'Platform'} · Added today</span>
                  </div>
                )}
              </div>
              <RowMenu label={`Actions for ${d.name}`} items={PASSKEY_MENU} onSelect={(id) => onMenu(d, id)} />
            </li>
          )
        })}
      </ul>
    )

  /* The console's Add device form as it is, word for word and in its order (owner, 10 Dec 2026: "same content as it is…
     revert the whole slider form… first everything in the thing, then we can redo if needed"): the four steps, the
     branded URL note, Device name and Device type side by side, Proceed. */
  const add = (
    <div className="bmu__pkadd">
      <Steps>
        <Step n={1} title="You will be asked to register a security key or a biometric authenticator (Windows Hello, Touch ID, Face ID)." />
        <Step n={2} title="To use an external authenticator, insert your security key (FIDO2 token) into a USB port." />
        <Step n={3} title="Enter a device name and choose the device type." />
        <Step n={4} title="Select Proceed." />
      </Steps>
      <Note title="Sign in from the branded URL" as="h4">
        To add a device, sign in using the branded URL. Cross-platform authenticators cannot be used as passkeys, but they can be used as a 2FA.
      </Note>
      {ADD_LOOK && <AuthenticatorGroups />}
      <div className={`bmu__pkaddrow${ADD_LOOK ? ' is-product' : ''}`}>
        <label className="bmu__field">
          <span>Device name</span>
          <input
            className={ADD_LOOK ? 'bmu__pkinput' : undefined}
            value={draft.deviceName ?? ''}
            autoFocus
            aria-invalid={!!nameError}
            aria-describedby={nameError ? `${uid}-err` : undefined}
            onChange={(e) => onDraft('deviceName', e.target.value)}
          />
          {nameError && (
            <p id={`${uid}-err`} className="bmu__error">
              {nameError}
            </p>
          )}
        </label>
        <div className="bmu__field">
          <span>Device type</span>
          {ADD_LOOK ? (
            <Dropdown label="Device type" placeholder="Select device type" value={type} options={PASSKEY_TYPES} onChange={(v) => onDraft('device', v)} />
          ) : (
            <Picker
              label="Device type"
              width="fill"
              placeholder="Select device type"
              value={type || null}
              options={PASSKEY_TYPES.map((t) => ({ value: t, label: t }))}
              onChange={(v) => onDraft('device', v)}
            />
          )}
          {typeError && <p className="bmu__error">{typeError}</p>}
        </div>
      </div>
    </div>
  )

  return (
    <Drawer
      open
      /* Esc, × and the scrim close the list; on the add page they go back to it, like Cancel. */
      onClose={page === 'add' ? back : close}
      width={560}
      title={page === 'list' ? 'Passkeys' : 'Add passkey'}
      head={head}
      actions={
        page === 'list' ? (
          <Button variant="brand" onClick={close}>
            Done
          </Button>
        ) : (
          <>
            <Button variant="ghost" onClick={back}>
              Cancel
            </Button>
            <Button variant="brand" onClick={save}>
              Proceed
            </Button>
          </>
        )
      }
    >
      <div className="u-sr-only" role="status" aria-live="polite" aria-atomic="true">
        {said && <span key={said.id}>{said.text}</span>}
      </div>
      <div className="bm8__cabody">
        <motion.div key={page} {...slide}>
          {page === 'list' && said && (
            <p className="bm8__casaid">
              <span className="bm8__casaidtext" title={said.text} aria-hidden>
                {said.text}
              </span>
              {said.undo && (
                <Button variant="ghost" size="sm" onClick={said.undo}>
                  Undo
                </Button>
              )}
            </p>
          )}
          {page === 'list' ? list : add}
        </motion.div>
      </div>
    </Drawer>
  )
}

/* Numbered steps, as the live page draws them. */
function Steps({ children }: { children: ReactNode }) {
  return <ol className="bmu__steps">{children}</ol>
}
function Step({ n, title, aside, children }: { n: number; title?: string; aside?: ReactNode; children?: ReactNode }) {
  return (
    <li className="bmu__step">
      <span className="bmu__stepn" aria-hidden>
        {n}
      </span>
      <div className="bmu__stepbody">
        <div className="bmu__steprow">
          {title && <p className="bmu__steptitle">{title}</p>}
          {aside}
        </div>
        {children}
      </div>
    </li>
  )
}

/* The setup key: grouped in fours, monospaced, copied whole without the spaces. */
function SecretKey({ value }: { value: string }) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), 1600)
    return () => clearTimeout(t)
  }, [copied])
  return (
    <div className="bmu__secret">
      <span className="bmu__secretlabel">Setup key</span>
      <div className="bmu__secretrow">
        <code>{value}</code>
        <IconButton
          icon={copied ? Check : Copy}
          size="sm"
          label={copied ? 'Copied' : 'Copy key'}
          onClick={() => {
            void navigator.clipboard?.writeText(value.replace(/\s/g, '')).catch(() => undefined)
            setCopied(true)
          }}
        />
      </div>
      <span className="u-sr-only" aria-live="polite">
        {copied ? 'Key copied' : ''}
      </span>
    </div>
  )
}

/* Six boxes, one digit each: typing moves on, Backspace moves back, a paste fills them all. */
function CodeBoxes({ value, label, onChange }: { value: string; label: string; onChange: (v: string) => void }) {
  const refs = useRef<(HTMLInputElement | null)[]>([])
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? '')
  const focus = (i: number) => refs.current[Math.max(0, Math.min(5, i))]?.focus()
  const put = (i: number, raw: string) => {
    const typed = raw.replace(/\D/g, '')
    if (!typed) return
    /* Never leave a gap: a digit typed past the end lands at the end. */
    const at = Math.min(i, value.length)
    const next = [...digits]
    typed.slice(0, 6 - at).split('').forEach((c, k) => (next[at + k] = c))
    onChange(next.join(''))
    focus(at + typed.length)
  }
  return (
    <div className="bmu__codes" role="group" aria-label={label}>
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el
          }}
          className="bmu__codebox"
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          maxLength={6}
          value={d}
          aria-label={`Digit ${i + 1}`}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => put(i, e.target.value)}
          onPaste={(e) => {
            e.preventDefault()
            put(0, e.clipboardData.getData('text'))
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace') {
              e.preventDefault()
              const at = d ? i : i - 1
              if (at < 0) return
              onChange(value.slice(0, at) + value.slice(at + 1))
              focus(at)
            } else if (e.key === 'ArrowLeft') focus(i - 1)
            else if (e.key === 'ArrowRight') focus(i + 1)
          }}
        />
      ))}
    </div>
  )
}

/** A method's live links (Setup guide, Contact us, Set up provider); nothing when the live page gives none. On the
    person's card or row while `userMethodGuides` is on and `methodLinksAdmin` is off; on the admin's rows once
    `methodLinksAdmin` is on. */
export function MethodLinks({ m, side = 'user' }: { m: Pick<AuthMethod, 'id' | 'name'>; side?: 'user' | 'admin' }) {
  const { showToast } = useBrand()
  const on = side === 'admin' ? LINKS_ADMIN : METHOD_GUIDES && !LINKS_ADMIN
  const links = on ? methodLinks(m.id) : []
  /* The live page's "Setup your own SMS / Email / WhatsApp provider" (Design only, with the guides): their pages are not
     built yet, so a toast says so. */
  const providers = on ? methodProviders(m.id) : []
  if (links.length === 0 && providers.length === 0) return null
  return (
    <span className="bmu__links">
      {links.map((l) => (
        <a key={l.label} className="bmu__link" href={l.href} target="_blank" rel="noreferrer">
          {l.label === 'Contact us' ? <Headset size={14} strokeWidth={1.9} aria-hidden /> : <BookOpen size={14} strokeWidth={1.9} aria-hidden />}
          {l.label}
          <ArrowUpRight size={12} strokeWidth={2} aria-hidden className="bmu__linkout" />
          <span className="u-sr-only"> for {m.name} (opens in a new tab)</span>
        </a>
      ))}
      {providers.map((p) => (
        <button key={p} type="button" className="bmu__link" onClick={() => showToast(`${p} setup: coming soon`)}>
          <Settings2 size={14} strokeWidth={1.9} aria-hidden />
          Set up {p}
          <span className="u-sr-only"> for {m.name}</span>
        </button>
      ))}
    </span>
  )
}

export function UserMethodCard({
  m,
  enrolled,
  ready,
  isActive,
  open,
  onOpen,
  onCancel,
  onActivate,
  draft,
  onDraft,
  onSave,
  questions,
  grid = GRID_SHAPE,
}: {
  m: AuthMethod
  enrolled: boolean
  /** Can be switched on: enrolled, nothing to set up, or a token the admin assigned. See `readyFor`. */
  ready: boolean
  isActive: boolean
  open: boolean
  /** Edit or Set up pressed: open the form, or close it (asking first when something was typed). */
  onOpen: (open: boolean) => void
  /** The form's Cancel: close it and drop what was typed. */
  onCancel: () => void
  onActivate: (on: boolean) => void
  /** The open form's working copy. */
  draft: Record<string, string>
  onDraft: (key: string, value: string) => void
  onSave: () => void
  /** Security Questions: how many questions the admin asks each person to set. */
  questions: number
  /** Grid Pattern: the grid the admin set. */
  grid?: GridShape
}) {
  const shape = enrolShapeFor(m.id)
  /* The pool this method sends from is empty: said quietly, in the person's words (`cantSendNote`). */
  const cantSend = SHEET_FIXES ? cantSendNote(m) : null
  const nothingToSetUp = shape.kind === 'none'
  /* A token an admin hands out. There is no setup for the person to do, and no
     switch until they hold one — so, before that, the card says who does it. */
  const adminIssued = shape.kind === 'assigned'
  /* SMS, call and email send to what is on the profile: nothing to set up here, only to switch on. */
  const fromProfile = profileFieldsFor(m.id) !== null
  /* Passkeys slide over the methods (rollout `passkeySlider`): the card itself never opens. */
  const slider = PASSKEY_SLIDER && shape.kind === 'passkey'

  return (
    <div className={`bm8__card bm8__card--method bmu__card ${open && !slider ? 'is-open' : ''}`}>
      <div className="bmu__head">
        <span className="bm8__tile bm8__tile--logo" aria-hidden>
          <MethodIcon name={m.name} size={36} plain />
        </span>

        <div className="bm8__info">
          <span className="bm8__name">
            {m.name}
            {/* The tip against the name, then the chips, as on the admin's rows. */}
            {m.summary && <TipDot text={m.description} label={`About ${m.name}`} />}
            {m.tier === 'Phishing-resistant' && (
              <i className="bm8__badge">
                <ShieldCheck size={11} strokeWidth={2.2} aria-hidden />
                Phishing-resistant
              </i>
            )}
            {/* The `Configured` this file's head promised and never drew (the testers' sheet, 28 Nov 2026): this
                person has set the method up. The person's word only; an admin's row has no such pill. */}
            {SHEET_FIXES && enrolled && <Badge tone="info">Configured</Badge>}
          </span>
          {/* The line, as on the admin's rows. */}
          <span className="bm8__blurb">{m.summary ?? m.description}</span>
          {cantSend && <span className="bmu__cantsend">{cantSend}</span>}
          {/* The live console's links for this method, out on the card rather than behind a menu: each opens in a new tab. */}
          <MethodLinks m={m} />
        </div>

        {/* One control per state. Before enrolment there is nothing to turn on,
            so there is no switch — not a disabled one, no switch. After
            enrolment there are two real and different choices: change what you
            gave us, and use this one or not. */}
        <div className="bm8__right">
          {fromProfile ? (
            ready ? (
              <div className="bm8__ctlrow">
                <Toggle checked={isActive} onChange={onActivate} label={`Use ${m.name}`} words={USER_WORDS} />
              </div>
            ) : (
              <span className="bmu__hint">Not on your profile</span>
            )
          ) : ready ? (
            <div className="bm8__ctlrow">
              {!nothingToSetUp && !adminIssued && (
                <IconButton icon={Settings} size="sm" tone="ghost" label={`Edit ${m.name}`} onClick={() => onOpen(!open)} />
              )}
              <Toggle checked={isActive} onChange={onActivate} label={`Use ${m.name}`} words={USER_WORDS} />
            </div>
          ) : adminIssued ? (
            <span className="bmu__hint">{shape.note}</span>
          ) : (
            <Button variant="link" size="sm" onClick={() => onOpen(!open)}>
              Configure
              <span className="u-sr-only"> {m.name}</span>
            </Button>
          )}
        </div>
      </div>

      {open && slider && (
        <EnrolForm methodId={m.id} shape={shape} draft={draft} onDraft={onDraft} questions={questions} grid={grid} onCancel={onCancel} onSave={onSave} />
      )}
      {open && !slider && !adminIssued && !fromProfile && (
        <div className="bmu__form">
          <EnrolForm
            methodId={m.id}
            shape={shape}
            draft={draft}
            onDraft={onDraft}
            questions={questions}
            grid={grid}
            onCancel={onCancel}
            onSave={onSave}
          />
        </div>
      )}
    </div>
  )
}

/* --- The forms ----------------------------------------------------------------
   One per shape rather than one schema-driven renderer, because these are not
   variations on a form — a phone number, a QR ceremony and three questions are
   three different kinds of asking, and the thing they share is a footer. */

const EMAIL_ERROR = 'Enter a valid email address.'
const PHONE_ERROR = 'Enter a phone number with country code.'

export function EnrolForm({
  shape,
  draft,
  onDraft,
  questions,
  onCancel,
  onSave,
  bare = false,
  methodId = '',
  grid = GRID_SHAPE,
}: {
  shape: EnrolShape
  draft: Record<string, string>
  onDraft: (key: string, value: string) => void
  questions: number
  onCancel: () => void
  onSave: () => void
  /** The slider holds Cancel and Save in its footer: none under the fields. */
  bare?: boolean
  /** The method it is for: the apps and tokens each have their own steps. */
  methodId?: string
  /** Grid Pattern: the grid the admin set (`gridShapeFrom`). The live console's 4 × 4 and four where it is not passed. */
  grid?: GridShape
}) {
  const uid = useId()
  const { showToast: toast } = useBrand()
  const issue = enrolIssue(shape.kind, draft, questions, shape.setup, grid)
  const value = (k: string) => (draft[k] ?? '').trim()
  /* Said only once something is typed: a blank field is not wrong, it is not done yet. */
  const emailError = value('email') && !isEmail(value('email')) ? EMAIL_ERROR : null
  const phoneError = value('phone') && !isPhone(value('phone')) ? PHONE_ERROR : null

  const footer = (saveLabel = 'Save') => bare ? null : (
    <div className="bmu__foot">
      <Button variant="ghost" size="sm" onClick={onCancel}>
        Cancel
      </Button>
      <Button variant="brand" size="sm" disabled={issue !== null} onClick={onSave}>
        {saveLabel}
      </Button>
    </div>
  )

  const errorLine = (id: string, text: string | null) =>
    text ? (
      <p id={id} className="bmu__error">
        {text}
      </p>
    ) : null

  switch (shape.kind) {
    case 'phone':
    case 'email':
    case 'alt-email': {
      const key = shape.kind === 'phone' ? 'phone' : 'email'
      const error = key === 'phone' ? phoneError : emailError
      return (
        <>
          {shape.changeLink && <p className="bmu__changelink">{shape.changeLink}</p>}
          <label className="bmu__field">
            <span>{shape.label}</span>
            <input
              type={shape.kind === 'phone' ? 'tel' : 'email'}
              value={draft[key] ?? ''}
              placeholder={shape.placeholder}
              aria-invalid={!!error}
              aria-describedby={error ? `${uid}-err` : undefined}
              onChange={(e) => onDraft(key, e.target.value)}
            />
          </label>
          {errorLine(`${uid}-err`, error)}
          {footer()}
        </>
      )
    }

    case 'phone-and-email':
      return (
        <>
          <p className="bmu__hint">This method sends to both, so both have to be on file.</p>
          <div className="bmu__pair">
            <label className="bmu__field">
              <span>Phone</span>
              <input
                type="tel"
                value={draft.phone ?? ''}
                placeholder="+1"
                aria-invalid={!!phoneError}
                aria-describedby={phoneError ? `${uid}-perr` : undefined}
                onChange={(e) => onDraft('phone', e.target.value)}
              />
              {errorLine(`${uid}-perr`, phoneError)}
            </label>
            <label className="bmu__field">
              <span>Email</span>
              <input
                type="email"
                value={draft.email ?? ''}
                placeholder="you@company.com"
                aria-invalid={!!emailError}
                aria-describedby={emailError ? `${uid}-eerr` : undefined}
                onChange={(e) => onDraft('email', e.target.value)}
              />
              {errorLine(`${uid}-eerr`, emailError)}
            </label>
          </div>
          {footer()}
        </>
      )

    case 'questions': {
      /* As many as the admin's "Questions to configure" asks for: most from the
         list, the rest written by the person. */
      const { presets, custom } = questionPlan(questions)
      const picked = Array.from({ length: presets }, (_, i) => draft[`q${i}`] ?? '')
      return (
        <>
          <p className="bmu__hint">
            Pick {presets} from the list and write {custom} of your own. Answers are not case sensitive.
          </p>
          {Array.from({ length: presets }, (_, i) => (
            <div className="bmu__pair" key={`p${i}`}>
              <label className="bmu__field">
                <span className="u-sr-only">Question {i + 1}</span>
                <Picker
                  label={`Security question ${i + 1}`}
                  width="fill"
                  value={draft[`q${i}`] || null}
                  placeholder="Select question"
                  /* A question already picked in another row is not offered again. */
                  options={SECURITY_QUESTIONS.filter((q) => q === picked[i] || !picked.includes(q)).map((q) => ({
                    value: q,
                    label: q,
                  }))}
                  onChange={(v) => onDraft(`q${i}`, v)}
                />
              </label>
              <label className="bmu__field">
                <span className="u-sr-only">Answer {i + 1}</span>
                <input value={draft[`a${i}`] ?? ''} placeholder="Answer" onChange={(e) => onDraft(`a${i}`, e.target.value)} />
              </label>
            </div>
          ))}
          {Array.from({ length: custom }, (_, j) => {
            const i = presets + j
            return (
              <div className="bmu__pair" key={`c${i}`}>
                <label className="bmu__field">
                  <span className="u-sr-only">Your own question {j + 1}</span>
                  <input
                    value={draft[`q${i}`] ?? ''}
                    placeholder="Your own question"
                    onChange={(e) => onDraft(`q${i}`, e.target.value)}
                  />
                </label>
                <label className="bmu__field">
                  <span className="u-sr-only">Answer {i + 1}</span>
                  <input value={draft[`a${i}`] ?? ''} placeholder="Answer" onChange={(e) => onDraft(`a${i}`, e.target.value)} />
                </label>
              </div>
            )
          })}
          {errorLine(`${uid}-qerr`, issue?.message || null)}
          {footer()}
        </>
      )
    }

    case 'grid': {
      const tiles = (draft.tiles ?? '').split(',').filter(Boolean)
      const { side, picks } = grid
      const numbers = gridNumbers(side)
      /* A grid other than the live console's 4 × 4 lays itself out by its side (`.bmu__grid.is-sized`). */
      const sized = side !== GRID_SHAPE.side
      const press = (i: number) => {
        const at = String(i)
        const next = tiles.includes(at) ? tiles.filter((t) => t !== at) : tiles.length < picks ? [...tiles, at] : tiles
        onDraft('tiles', next.join(','))
        /* A new pattern is a new sequence to type. */
        onDraft('sequence', '')
      }
      return (
        <>
          <Steps>
            <Step n={1} title={`Select the ${picks} tiles forming a unique pattern`}>
              <div
                className={`bmu__grid${sized ? ' is-sized' : ''}`}
                style={sized ? ({ '--bmu-grid-side': side } as CSSProperties) : undefined}
                role="group"
                aria-label="Pattern grid"
              >
                {numbers.map((num, i) => (
                  <button key={i} type="button" className={`bmu__tile${tiles.includes(String(i)) ? ' is-on' : ''}`} aria-pressed={tiles.includes(String(i))} aria-label={`Row ${Math.floor(i / side) + 1}, column ${(i % side) + 1}, ${num}`} onClick={() => press(i)}>
                    {num}
                  </button>
                ))}
              </div>
            </Step>
            <Step n={2} title="Enter the numbers in selected order sequence">
              {GRID_NOTE ? (
                /* Owner, 10 Dec 2026: "make this a note", then "make this a yellow warning type". The live console's banner, with sign in for its "logins". */
                <Callout tone="notice" title="Remember the sequence">
                  Remember the exact sequence of locations you select during setup, as you will need to select the same locations each time you sign in.
                </Callout>
              ) : (
                <p className="bmu__hint">Remember the exact sequence of locations you select, as you will need to select the same locations to sign in.</p>
              )}
              <label className="bmu__field">
                <span className="u-sr-only">Numbers in the sequence</span>
                <input value={draft.sequence ?? ''} inputMode="numeric" placeholder="Enter numbers in the sequence" onChange={(e) => onDraft('sequence', e.target.value)} />
              </label>
              {errorLine(`${uid}-gerr`, issue?.message || null)}
            </Step>
          </Steps>
          {footer('Confirm pattern')}
        </>
      )
    }

    case 'push-app':
    case 'authenticator': {
      if (shape.setup === 'unavailable') {
        return (
          <>
            <p className="bmu__hint">{shape.note}</p>
            <div className="bmu__foot">
              <Button variant="ghost" size="sm" onClick={onCancel}>
                Close
              </Button>
            </div>
          </>
        )
      }
      const flow = APP_FLOW[methodId] ?? APP_FLOW['google-auth']
      return (
        <>
          <Steps>
            <Step
              n={1}
              title={`Install ${flow.app}`}
              aside={
                <span className="bmu__stores">
                  {flow.stores.map((p) => (
                    <Button
                      key={p}
                      variant="secondary"
                      size="sm"
                      icon={METHOD_GUIDES ? undefined : p === 'Windows' ? Monitor : Smartphone}
                      onClick={() => toast(`${p} download is not live in this prototype.`)}
                    >
                      {/* The platform's own mark (owner, 14 Dec 2026: "for platform use their own logo"). */}
                      {METHOD_GUIDES && p in STORE_MARK && <PlatformMark platform={STORE_MARK[p as keyof typeof STORE_MARK]} size={14} />}
                      {p}
                    </Button>
                  ))}
                </span>
              }
            />
            <Step n={2} title={flow.secret ? 'Scan the QR code, or enter the key' : 'Scan the QR code'}>
              <div className="bmu__scan">
                {/* A drawn stand-in, not a real code. A prototype that renders a
                    scannable QR is a prototype that enrolls a real device. */}
                <span className="bmu__qr" aria-hidden>
                  <QrCode size={88} strokeWidth={1.1} />
                </span>
                {flow.secret && <SecretKey value={DUMMY_SECRET} />}
              </div>
            </Step>
            {!shape.setup && (
              <Step
                n={3}
                title="Enter the 6-digit code"
              >
                <CodeBoxes value={draft.code ?? ''} label={`Code from ${flow.app}`} onChange={(v) => onDraft('code', v)} />
              </Step>
            )}
          </Steps>
          {/* The live page registers a scan by itself; a prototype has nothing to watch for it, so the press says it. */}
          {footer(shape.setup ? 'Confirm registration' : 'Save')}
        </>
      )
    }

    case 'token': {
      /* RSA is not a serial you type: three steps, and a test that your admin set you up (live page, 7 Oct 2026). */
      if (methodId === 'rsa') {
        return (
          <>
            <Steps>
              <Step n={1}>
                <p className="bmu__hint">Make sure you are registered and present in the RSA Authentication Manager.</p>
              </Step>
              <Step n={2}>
                <p className="bmu__hint">Confirm if admin has configured the MFA for you.</p>
              </Step>
              <Step n={3}>
                <p className="bmu__hint">Test whether RSA Authenticator (SecurID) is configured for your account, then save.</p>
                <Button
                  variant="link"
                  size="sm"
                  onClick={() => {
                    onDraft('serial', 'tested')
                    toast('RSA Authenticator (SecurID) is configured for your account.')
                  }}
                >
                  Click here to test if MFA is configured for me
                </Button>
              </Step>
            </Steps>
            {footer()}
          </>
        )
      }
      return (
        <>
          <Steps>
            <Step n={1}>
              <p className="bmu__hint">Insert your Hardware Token into a USB port.</p>
            </Step>
            <Step n={2}>
              <p className="bmu__hint">Click on Enter Your OTP field, and touch the Hardware Token button.</p>
            </Step>
            <Step n={3}>
              <p className="bmu__hint">When the OTP is entered in the field below, click on Save to save the configuration.</p>
              <label className="bmu__field">
                <span>Add {tokenName(methodId)}</span>
                <input value={draft.serial ?? ''} placeholder="Enter your OTP" onChange={(e) => onDraft('serial', e.target.value)} />
              </label>
            </Step>
          </Steps>
          {footer()}
        </>
      )
    }

    case 'passkey':
      /* Two kinds of authenticator, as the live page groups them; one picked, then Add device. */
      return (
        <>
          {PASSKEY_SLIDER ? <PasskeyDrawer draft={draft} onDraft={onDraft} onCancel={onCancel} onSave={onSave} /> : PASSKEY_TILES ? <PasskeyEnrol draft={draft} onDraft={onDraft} onCancel={onCancel} onSave={onSave} bare={bare} /> : PASSKEY_GROUPS.map((g) => (
            <section key={g.title} className="bmu__pkgroup">
              <h4>{g.title}</h4>
              <p className="bmu__hint">{g.blurb}</p>
              <div className="bmu__pkopts" role="radiogroup" aria-label={g.title}>
                {g.options.map((o) => (
                  <button
                    key={o}
                    type="button"
                    role="radio"
                    aria-checked={draft.device === o}
                    className={`bmu__pkopt${draft.device === o ? ' is-on' : ''}`}
                    onClick={() => onDraft('device', o)}
                  >
                    {o}
                  </button>
                ))}
              </div>
            </section>
          ))}
          {!PASSKEY_TILES && !PASSKEY_SLIDER && footer('Add device')}
        </>
      )

    default:
      return (
        <>
          <p className="bmu__hint">{shape.note ?? 'Nothing to set up.'}</p>
          <div className="bmu__foot">
            <Button variant="ghost" size="sm" onClick={onCancel}>
              <X size={13} strokeWidth={2} aria-hidden />
              Close
            </Button>
          </div>
        </>
      )
  }
}

/* What the profile holds for the methods in this panel, read only (owner, 7 Oct 2026: "a card with the email and the
   phone number in a non-editable format"). One card for the panel: the fields its methods send to, each with what is
   on file, or "Not added". Changing them is on the profile page, not here. */
export function ProfileFacts({ methods }: { methods: readonly Pick<AuthMethod, 'id'>[] }) {
  const { showToast } = useBrand()
  const fields = [...new Set(methods.flatMap((m) => profileFieldsFor(m.id) ?? []))] as ProfileField[]
  if (fields.length === 0) return null
  return (
    <section className="bmu__profile" aria-label="From your profile">
      <div className="bmu__profilebar">
        <h3 className="bmu__profilehead">From your profile</h3>
        {/* Opens the profile page in this tab, where the phone and the email are changed (21 Oct 2026). The page is not built yet. */}
        <Button variant="link" size="sm" iconRight={ArrowUpRight} onClick={() => showToast('Your profile page is not built in this prototype.')}>
          Update information
        </Button>
      </div>
      <dl className="bmu__profilegrid">
        {fields.map((k) => (
          <div key={k}>
            <dt>{PROFILE_LABEL[k]}</dt>
            <dd className={PROFILE[k] ? undefined : 'is-empty'}>{PROFILE[k] || 'Not added'}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
