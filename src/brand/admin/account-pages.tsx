import { useState, type ReactNode } from 'react'
import { AppWindow, ChevronRight, CreditCard, Fingerprint, IdCard, KeyRound, Palette, Rocket, Star, Trash2, UserRound } from 'lucide-react'

import { Badge, Button, CheckRow, Drawer, type MenuItem } from '../kit'
import { PageHead } from '../Shell'
import { useBrand, type BrandScreen } from '../store'
import { AdminList } from './AdminList'
import { useDelete } from './list-actions'
import { FormSlider, TextRow } from './FormSlider'
import { savedCards, type SavedCard } from './seed'

/* -----------------------------------------------------------------------------
   Getting started, and License > Manage cards (the live "Saved Cards"), read 26 Nov 2026.
   -------------------------------------------------------------------------- */

/* --- Getting started ---------------------------------------------------------------------------------------------- */

/* "Customize your Use Case" was not opened in the live console. Here it lists the setups the Dashboard's own cards
   offer, each opening its page: inferred, and said so in the hand-off. */
const USE_CASES: { title: string; blurb: string; icon: typeof Rocket; screen?: BrandScreen }[] = [
  { title: 'Set up single sign-on', blurb: 'Add an application and let users sign in to it.', icon: AppWindow, screen: { name: 'applications' } },
  { title: 'Add or import users', blurb: 'Create users, or bring them in from a CSV file.', icon: UserRound, screen: { name: 'users' } },
  { title: 'Set up 2FA', blurb: 'Choose the methods users verify with.', icon: KeyRound, screen: { name: 'methods' } },
  { title: 'Decide who gets in', blurb: 'Write the policies that allow, ask for MFA or deny.', icon: Fingerprint, screen: { name: 'policies' } },
  { title: 'Connect an identity source', blurb: 'Sign users in with SAML, OAuth, or AD and LDAP.', icon: IdCard },
  { title: 'Brand the sign-in page', blurb: 'Your logo, colours and words on every page users see.', icon: Palette },
]

export function GettingStartedPage() {
  const store = useBrand()
  const [open, setOpen] = useState(false)
  return (
    <div className="bpage badm">
      <PageHead title="Getting started" />
      <section className="badm__start">
        <span className="badm__start-art" aria-hidden>
          <Rocket size={40} strokeWidth={1.5} />
        </span>
        <h2>Get started in minutes</h2>
        <p>Manage applications, users, groups and more. Start by choosing your use case, then set up each feature.</p>
        <Button variant="brand" onClick={() => setOpen(true)}>
          Customize your use case
        </Button>
        <p className="badm__start-foot">
          Want an on-premise solution?{' '}
          <Button variant="link" onClick={() => store.showToast('The on-premise download is not part of this prototype.')}>
            Download here
          </Button>
        </p>
      </section>

      <Drawer open={open} onClose={() => setOpen(false)} title="Customize your use case" width={520}>
        <ul className="badm__cases">
          {USE_CASES.map((c) => {
            const Icon = c.icon
            return (
              <li key={c.title}>
                <button
                  type="button"
                  className="badm__case"
                  onClick={() => {
                    if (c.screen) store.go(c.screen)
                    else store.showToast(`${c.title}: coming soon.`)
                    setOpen(false)
                  }}
                >
                  <Icon size={20} strokeWidth={1.8} aria-hidden />
                  <span>
                    <strong>{c.title}</strong>
                    <span>{c.blurb}</span>
                  </span>
                  <ChevronRight size={16} aria-hidden />
                </button>
              </li>
            )
          })}
        </ul>
      </Drawer>
    </div>
  )
}

/* --- Manage cards ---------------------------------------------------------------------------------------------------- */

/* The card's brand from its first digit, enough for a prototype. Only the brand and the last four are kept. */
const brandOf = (digits: string) => ({ '4': 'Visa', '5': 'Mastercard', '3': 'American Express', '6': 'Discover' })[digits[0]] ?? 'Card'

/** `embedded`: drawn inside the Proposed Settings page, which holds the one orange button and the leave guard. */
export function ManageCardsPage({ head, embedded = false }: { head?: ReactNode; embedded?: boolean } = {}) {
  const store = useBrand()
  const rows = savedCards.use()
  const [adding, setAdding] = useState(false)
  const del = useDelete(savedCards, (c) => `${c.brand} ending ${c.last4}`, 'card')

  const makeDefault = (c: SavedCard) => {
    savedCards.restore(savedCards.all().map((x) => ({ ...x, isDefault: x.id === c.id })))
    store.showToast(`${c.brand} ending ${c.last4} is the default card.`)
  }

  return (
    <AdminList
      head={head}
      embedded={embedded}
      table="saved-cards"
      title="Saved cards"
      rows={rows}
      noun="cards"
      name={(c) => `${c.brand} ending ${c.last4}`}
      columns={[
        {
          id: 'card',
          label: 'Card',
          cell: (c) => (
            <span className="badm__card">
              <CreditCard size={18} strokeWidth={1.8} aria-hidden />
              {`${c.brand} ending ${c.last4}`}
              {c.isDefault && <Badge tone="info">Default</Badge>}
            </span>
          ),
        },
        { id: 'holder', label: 'Name on card', muted: true, cell: (c) => c.holder },
        { id: 'expires', label: 'Expires', muted: true, cell: (c) => c.expires },
      ]}
      menu={(c): MenuItem[] => [
        ...(c.isDefault ? [] : [{ id: 'default', label: 'Make default', icon: Star }]),
        { id: 'delete', label: 'Delete', icon: Trash2, danger: true, divide: !c.isDefault },
      ]}
      onMenu={(c, id) => (id === 'default' ? makeDefault(c) : del.ask(c))}
      add={{ label: 'Add card', run: () => setAdding(true) }}
      empty={{ icon: CreditCard, title: 'No saved cards yet' }}
    >
      <CardForm
        open={adding}
        embedded={embedded}
        onClose={() => setAdding(false)}
        onSaved={(c) => {
          store.showToast(`${c.brand} ending ${c.last4} saved.`)
          setAdding(false)
        }}
      />
      {del.dialog}
    </AdminList>
  )
}

const blankCard = { holder: '', number: '', expiry: '', cvc: '', isDefault: false }

function CardForm({ open, embedded, onClose, onSaved }: { open: boolean; embedded: boolean; onClose: () => void; onSaved: (c: SavedCard) => void }) {
  const [draft, setDraft] = useState(blankCard)
  const [tried, setTried] = useState(false)
  const [was, setWas] = useState(open)
  if (open !== was) {
    setWas(open)
    if (open) {
      setDraft(blankCard)
      setTried(false)
    }
  }
  const set = (p: Partial<typeof blankCard>) => setDraft((d) => ({ ...d, ...p }))
  const digits = draft.number.replace(/\D/g, '')
  const errors = {
    holder: !draft.holder.trim() ? 'Enter the name on the card.' : null,
    number: digits.length < 13 || digits.length > 19 ? 'Enter a card number of 13 to 19 digits.' : null,
    expiry: !/^(0[1-9]|1[0-2])\/\d{2}$/.test(draft.expiry.trim()) ? 'Enter the expiry as MM/YY.' : null,
    cvc: !/^\d{3,4}$/.test(draft.cvc.trim()) ? 'Enter the 3 or 4 digit security code.' : null,
  }
  const show = (k: keyof typeof errors) => (tried ? errors[k] : null)

  const save = (): boolean => {
    if (Object.values(errors).some(Boolean)) {
      setTried(true)
      return false
    }
    const isDefault = draft.isDefault || savedCards.all().length === 0
    if (isDefault) savedCards.restore(savedCards.all().map((c) => ({ ...c, isDefault: false })))
    onSaved(savedCards.add({ brand: brandOf(digits), last4: digits.slice(-4), holder: draft.holder.trim(), expires: draft.expiry.trim(), isDefault }))
    return true
  }

  return (
    <FormSlider
      open={open}
      title="Add card"
      dirty={JSON.stringify(draft) !== JSON.stringify(blankCard)}
      onClose={onClose}
      onSave={save}
      saveLabel="Save card"
      embedded={embedded}
    >
      <TextRow label="Name on card" required value={draft.holder} onChange={(holder) => set({ holder })} error={show('holder')} />
      <TextRow label="Card number" required value={draft.number} placeholder="1234 5678 9012 3456" onChange={(number) => set({ number })} error={show('number')} />
      <TextRow label="Expiry" required value={draft.expiry} placeholder="MM/YY" onChange={(expiry) => set({ expiry })} error={show('expiry')} />
      <TextRow label="Security code" required type="password" value={draft.cvc} placeholder="CVC" onChange={(cvc) => set({ cvc })} error={show('cvc')} />
      <CheckRow label="Make this the default card" checked={draft.isDefault} onChange={(isDefault) => set({ isDefault })} />
    </FormSlider>
  )
}
