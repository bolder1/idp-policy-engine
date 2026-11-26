import { useState } from 'react'
import { Copy, Download, Eye, EyeOff, KeyRound, Laptop, Monitor, RotateCw, ShieldQuestion, Smartphone, TabletSmartphone, Trash2, Upload, type LucideIcon } from 'lucide-react'

import { Badge, Button, Confirm, IconButton, Toggle } from '../kit'
import { PageHead } from '../Shell'
import { useBrand } from '../store'
import { FormRow, FormSlider } from './FormSlider'
import { FileDrop } from './trusted-devices-page'
import { MDM_OS, mdmConfig, type CaCert, type MdmOs } from './seed3-ops'
import './admin-ops.css'

/* -----------------------------------------------------------------------------
   Devices > MDM configuration (the live page, read 26 Nov 2026, A §6). No tabs, no Save.

   Copied: the caption; Trusted CA certificates (Upload CA chain, "No certificates uploaded"); Shared secret (Generate,
   Rotate, Export ExtensionData; a rotation keeps the old secret valid for 24 hours); Operating systems (iOS and macOS
   header-based, Android and Windows certificate-based, Other operating systems denies if enabled; each a switch).
   The live copy says the secret is "below" though it sits above; here it says above.
   INFERRED: what the live page does on upload and generate (neither was triggered). The upload reads the chosen file
   and counts its PEM certificates; the secret is random, made in the browser, and never leaves it. The switches save
   at once, as the live page has no Save (not verified).
   -------------------------------------------------------------------------- */

const OS_ICON: Record<MdmOs, LucideIcon> = { ios: Smartphone, macos: Laptop, android: TabletSmartphone, windows: Monitor, other: ShieldQuestion }

const today = () => new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
const inADay = () =>
  new Date(Date.now() + 24 * 3600 * 1000).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })

function randomSecret(): string {
  const bytes = new Uint8Array(32)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

export function MdmPage() {
  const store = useBrand()
  const config = mdmConfig.use()
  const [uploading, setUploading] = useState(false)
  const [removing, setRemoving] = useState<CaCert | null>(null)
  const [rotating, setRotating] = useState(false)
  const [shown, setShown] = useState(false)

  const generate = () => {
    mdmConfig.set({ ...config, secret: { value: randomSecret(), created: today() } })
    store.showToast('Shared secret generated.')
  }
  const rotate = () => {
    if (!config.secret) return
    mdmConfig.set({ ...config, secret: { value: randomSecret(), created: today() }, previous: { value: config.secret.value, until: inADay() } })
    setRotating(false)
    setShown(false)
    store.showToast('Shared secret rotated. The previous one stays valid for 24 hours.')
  }
  const copy = (value: string) => {
    void navigator.clipboard?.writeText(value).then(
      () => store.showToast('Secret copied.'),
      () => store.showToast('The secret could not be copied.', undefined, { tone: 'warning' }),
    )
  }
  const flipOs = (id: MdmOs, on: boolean) => {
    mdmConfig.set({ ...config, os: { ...config.os, [id]: on } })
    const name = MDM_OS.find((o) => o.id === id)?.name ?? id
    store.showToast(id === 'other' ? (on ? 'Sign-ins from other operating systems are denied.' : 'Other operating systems sign in normally.') : `${name} check ${on ? 'enabled' : 'disabled'}.`)
  }

  return (
    <div className="bpage badm">
      <PageHead
        title="MDM configuration"
        caption="Verify MDM-managed devices at sign-in: Apple devices by the signed MDM header, Android and Windows by a device certificate challenge."
      />
      <div className="badm-ops__stack">
        <div className="badm-ops__cols">
          <section className="badm-ops__card" aria-labelledby="mdm-ca">
            <div className="badm-ops__cardhead">
              <div>
                <h2 id="mdm-ca">Trusted CA certificates</h2>
                <p>Root CAs that anchor the certificate challenge on Android and Windows</p>
              </div>
              <Button variant="brand" icon={Upload} onClick={() => setUploading(true)}>
                Upload CA chain
              </Button>
            </div>
            {config.certs.length === 0 ? (
              <p className="badm-ops__none">No certificates uploaded</p>
            ) : (
              <ul className="badm-ops__rows">
                {config.certs.map((c) => (
                  <li key={c.id} className="badm-ops__row">
                    <div>
                      <strong>{c.file}</strong>
                      <span>
                        {c.count} {c.count === 1 ? 'certificate' : 'certificates'}, uploaded {c.uploaded}
                      </span>
                    </div>
                    <div className="badm-ops__rowend">
                      <IconButton icon={Trash2} label={`Remove ${c.file}`} onClick={() => setRemoving(c)} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="badm-ops__card" aria-labelledby="mdm-secret">
            <div className="badm-ops__cardhead">
              <div>
                <h2 id="mdm-secret">Shared secret</h2>
                <p>Per-customer HS256 secret for the MDM SSO extension</p>
                <p>Rotating generates a new secret and keeps the previous one valid for 24 hours while your MDM re-pushes the profile.</p>
              </div>
            </div>
            {config.secret ? (
              <ul className="badm-ops__rows">
                <li className="badm-ops__row">
                  <div>
                    <strong>Current secret</strong>
                    <span className="badm-ops__mono">{shown ? config.secret.value : '•'.repeat(24)}</span>
                    <span>Created {config.secret.created}</span>
                  </div>
                  <div className="badm-ops__rowend">
                    <IconButton icon={shown ? EyeOff : Eye} label={shown ? 'Hide secret' : 'Show secret'} pressed={shown} onClick={() => setShown(!shown)} />
                    <IconButton icon={Copy} label="Copy secret" onClick={() => config.secret && copy(config.secret.value)} />
                  </div>
                </li>
                {config.previous && (
                  <li className="badm-ops__row">
                    <div>
                      <strong>Previous secret</strong>
                      <span>Valid until {config.previous.until}</span>
                    </div>
                  </li>
                )}
              </ul>
            ) : (
              <p className="badm-ops__none">No secret yet</p>
            )}
            <div className="badm-ops__acts">
              {!config.secret && (
                <Button variant="secondary" icon={KeyRound} onClick={generate}>
                  Generate secret
                </Button>
              )}
              <Button variant="secondary" icon={RotateCw} disabled={!config.secret} onClick={() => setRotating(true)}>
                Rotate secret
              </Button>
              <Button variant="secondary" icon={Download} disabled={!config.secret} onClick={() => store.showToast('ExtensionData exported.')}>
                Export ExtensionData
              </Button>
            </div>
          </section>
        </div>

        <section className="badm-ops__card" aria-labelledby="mdm-os">
          <div className="badm-ops__cardhead">
            <div>
              <h2 id="mdm-os">Operating systems</h2>
              <p>
                iOS and macOS validate the MDM-signed header (provision the shared secret above); Android and Windows prompt the user for a
                device certificate issued by your uploaded root CA. Enable Other operating systems to deny sign-ins from any OS not listed here.
              </p>
            </div>
          </div>
          <ul className="badm-ops__rows" aria-label="Operating systems">
            {MDM_OS.map((o) => {
              const Icon = OS_ICON[o.id]
              return (
                <li key={o.id} className="badm-ops__os">
                  <Icon size={18} strokeWidth={1.9} aria-hidden />
                  <span>{o.name}</span>
                  <Badge tone="neutral" className="badm-ops__os-check">
                    {o.check}
                  </Badge>
                  <Toggle checked={config.os[o.id]} onChange={(on) => flipOs(o.id, on)} label={o.name} />
                </li>
              )
            })}
          </ul>
        </section>
      </div>

      <UploadChain
        open={uploading}
        onClose={() => setUploading(false)}
        onUploaded={(cert) => {
          setUploading(false)
          mdmConfig.set({ ...mdmConfig.get(), certs: [...mdmConfig.get().certs, cert] })
          store.showToast(`${cert.file} uploaded.`)
        }}
      />
      <Confirm
        open={!!removing}
        onClose={() => setRemoving(null)}
        tone="removed"
        title={removing ? `Remove ${removing.file}?` : 'Remove certificate'}
        confirmLabel="Remove"
        onConfirm={() => {
          if (!removing) return
          const before = mdmConfig.get()
          mdmConfig.set({ ...before, certs: before.certs.filter((c) => c.id !== removing.id) })
          store.showToast(`${removing.file} removed.`, { label: 'Undo', run: () => mdmConfig.set({ ...mdmConfig.get(), certs: before.certs }) }, { tone: 'removed' })
          setRemoving(null)
        }}
      >
        Android and Windows devices with a certificate from this CA stop passing the check.
      </Confirm>
      <Confirm
        open={rotating}
        onClose={() => setRotating(false)}
        title="Rotate the shared secret?"
        confirmLabel="Rotate secret"
        destructive={false}
        onConfirm={rotate}
      >
        The current secret stays valid for 24 hours while your MDM re-pushes the profile.
      </Confirm>
    </div>
  )
}

function UploadChain({ open, onClose, onUploaded }: { open: boolean; onClose: () => void; onUploaded: (c: CaCert) => void }) {
  const [file, setFile] = useState<File | null>(null)
  const [count, setCount] = useState<number | null>(null)
  const [tried, setTried] = useState(false)
  const [was, setWas] = useState(open)
  if (open !== was) {
    setWas(open)
    if (open) {
      setFile(null)
      setCount(null)
      setTried(false)
    }
  }
  const pick = (f: File) => {
    setFile(f)
    setCount(null)
    setTried(false)
    f.text().then(
      (t) => setCount((t.match(/-----BEGIN CERTIFICATE-----/g) ?? []).length),
      () => setCount(0),
    )
  }
  const error = !file ? 'Choose a certificate file.' : count === 0 ? 'This file has no PEM certificate in it.' : null
  const save = () => {
    if (error || !file || count === null) {
      setTried(true)
      return false
    }
    onUploaded({ id: `ca-${Date.now().toString(36)}`, file: file.name, count, uploaded: today() })
    return true
  }
  return (
    <FormSlider open={open} title="Upload CA chain" dirty={!!file} onClose={onClose} onSave={save} saveLabel="Upload">
      <FormRow label="CA chain" required error={tried ? error : null}>
        <FileDrop
          accept=".pem,.crt,.cer"
          file={file}
          onFile={pick}
          prompt="Drag and drop your CA chain here"
          hint="Supported format: PEM (.pem, .crt, .cer)"
          invalid={tried && !!error}
        />
      </FormRow>
    </FormSlider>
  )
}
