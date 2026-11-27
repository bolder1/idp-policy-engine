import { useState } from 'react'
import { Check, ClipboardCheck, Pencil, Trash2, UserPlus, UsersRound, X } from 'lucide-react'

import { Badge, Confirm, Drawer, Note, Tabs } from '../kit'
import { Picker } from '../picker'
import { PageHead } from '../Shell'
import { useBrand } from '../store'
import { SliderActions } from '../screens/select-rows'
import { AdminList } from './AdminList'
import { editDelete, useDelete } from './list-actions'
import { FormRow } from './FormSlider'
import { accessRequests, sharedIdentities, type AccessRequest, type SharedIdentity } from './seed'

/* -----------------------------------------------------------------------------
   Users > Manage shared identity, and Automations > Approvals (App approvals): the live console's pages (read 26 Nov
   2026). Approvals' columns are inferred from the request a user raises, as the live tenant had none.
   -------------------------------------------------------------------------- */

const nowStamp = () =>
  new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })

/* --- Manage shared identity --------------------------------------------------------------------------------------- */

export function SharedIdentityPage() {
  const store = useBrand()
  const rows = sharedIdentities.use()
  /** null: closed. 'new': adding. Otherwise the identity being edited. */
  const [open, setOpen] = useState<SharedIdentity | 'new' | null>(null)
  const del = useDelete(sharedIdentities, (s) => s.email, 'shared identity')
  const nameOf = (email: string) => store.users.find((u) => u.email === email)?.name ?? email

  return (
    <AdminList
      table="shared-identity"
      title="Manage shared identity"
      rows={rows}
      noun="shared identities"
      name={(s) => s.email}
      search={{ placeholder: 'Search users', text: (s) => `${s.email} ${s.firstName} ${s.lastName}` }}
      columns={[
        {
          id: 'email',
          label: 'Email',
          sort: (a, b) => a.email.localeCompare(b.email),
          cell: (s) => (
            <button type="button" className="btable__link" onClick={() => setOpen(s)}>
              {s.email}
            </button>
          ),
        },
        { id: 'first', label: 'First name', muted: true, cell: (s) => s.firstName },
        { id: 'last', label: 'Last name', muted: true, cell: (s) => s.lastName },
        { id: 'with', label: 'Shared with', muted: true, cell: (s) => s.sharedWith.map(nameOf).join(', ') },
      ]}
      menu={() => editDelete(Pencil, Trash2)}
      onMenu={(s, id) => (id === 'edit' ? setOpen(s) : del.ask(s))}
      add={{ label: 'Add shared identity', icon: UserPlus, run: () => setOpen('new') }}
      empty={{ icon: UsersRound, title: 'No identities shared yet' }}
    >
      <ShareSlider key={open === null ? 'closed' : open === 'new' ? 'new' : open.id} identity={open} onClose={() => setOpen(null)} />
      {del.dialog}
    </AdminList>
  )
}

/* The live dialog's two steps: Select user (the shared account), then Assign users (who signs in as it). An edit opens
   on the second step: the account is the row. */
function ShareSlider({ identity, onClose }: { identity: SharedIdentity | 'new' | null; onClose: () => void }) {
  const store = useBrand()
  const editing = identity && identity !== 'new' ? identity : null
  const [step, setStep] = useState<1 | 2>(editing ? 2 : 1)
  const [account, setAccount] = useState<string | null>(editing?.email ?? null)
  const [people, setPeople] = useState<string[]>(editing?.sharedWith ?? [])
  const [tried, setTried] = useState(false)
  const taken = sharedIdentities.use().map((s) => s.email)
  const accounts = store.users.filter((u) => !taken.includes(u.email) || u.email === editing?.email)
  const others = store.users.filter((u) => u.email !== account)
  const accountError = !account ? 'Choose a user.' : null
  const peopleError = people.length === 0 ? 'Choose at least one user.' : null

  const save = () => {
    if (peopleError) {
      setTried(true)
      return
    }
    if (editing) {
      sharedIdentities.update({ ...editing, sharedWith: people })
      store.showToast(`${editing.email} saved.`)
    } else if (account) {
      const u = store.users.find((x) => x.email === account)
      const [firstName, ...rest] = (u?.name ?? account).split(' ')
      sharedIdentities.add({ email: account, firstName, lastName: rest.join(' '), sharedWith: people })
      store.showToast(`${account} shared.`)
    }
    onClose()
  }

  return (
    <Drawer
      open={identity !== null}
      onClose={onClose}
      title={editing ? `Edit ${editing.email}` : 'Add shared identity'}
      caption={step === 1 ? 'Choose a user to share identity' : 'Choose users you want to share with'}
      width={560}
      actions={
        step === 1 ? (
          <SliderActions
            onCancel={onClose}
            primary={{
              label: 'Next',
              run: () => {
                if (accountError) setTried(true)
                else {
                  setTried(false)
                  setStep(2)
                }
              },
            }}
            another={null}
          />
        ) : (
          <SliderActions onCancel={onClose} primary={{ label: 'Save', run: save }} another={editing ? null : { label: 'Back', run: () => setStep(1) }} />
        )
      }
    >
      <div className="bmc__fields">
        {step === 1 ? (
          <>
            {/* The live dialog's info line, as the one Note (16 Oct 2026). */}
            <Note title="Shared identity">Once users are added, this user can only be reached by signing in as one of them.</Note>
            <FormRow label="User" required error={tried ? accountError : null}>
              <Picker
                label="User"
                width="fill"
                size="md"
                searchable
                placeholder="Select user to share identity"
                value={account}
                options={accounts.map((u) => ({ value: u.email, label: u.email, meta: u.name }))}
                onChange={setAccount}
              />
            </FormRow>
          </>
        ) : (
          <FormRow label="Share with" required error={tried ? peopleError : null}>
            <Picker
              label="Share with"
              width="fill"
              size="md"
              searchable
              multiple
              noun="users"
              placeholder="Choose users"
              value={people}
              options={others.map((u) => ({ value: u.email, label: u.email, meta: u.name }))}
              onChange={(e) => setPeople((cur) => (cur.includes(e) ? cur.filter((x) => x !== e) : [...cur, e]))}
            />
          </FormRow>
        )}
      </div>
    </Drawer>
  )
}

/* --- App approvals ------------------------------------------------------------------------------------------------- */

type ApprovalTab = 'pending' | 'history'

export function ApprovalsPage() {
  const store = useBrand()
  const all = accessRequests.use()
  const [tab, setTab] = useState<ApprovalTab>('pending')
  const [denying, setDenying] = useState<AccessRequest | null>(null)
  const pending = all.filter((r) => !r.decision)
  const history = all.filter((r) => r.decision)
  const me = store.users[0]?.email ?? 'admin'

  const decide = (r: AccessRequest, approved: boolean) => {
    const before = accessRequests.all()
    accessRequests.update({ ...r, decision: { approved, by: me, on: nowStamp() } })
    store.showToast(
      `${r.name} ${approved ? 'approved for' : 'denied'} ${r.app}.`,
      { label: 'Undo', run: () => accessRequests.restore(before) },
      { tone: approved ? 'success' : 'removed' },
    )
  }

  const head = (
    <>
      <PageHead title="App approvals" caption="Approve or deny app access requests raised by end users." />
      <Tabs
        className="bx-tabs--line badm__tabs"
        name="Approvals"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'pending', label: 'Pending' },
          { value: 'history', label: 'History' },
        ]}
      />
    </>
  )

  const who = {
    id: 'user',
    label: 'User',
    sort: (a: AccessRequest, b: AccessRequest) => a.email.localeCompare(b.email),
    cell: (r: AccessRequest) => (
      <span className="badm__who">
        <span>{r.email}</span>
        <span className="badm__sub">{r.name}</span>
      </span>
    ),
  }
  const app = { id: 'app', label: 'Application', cell: (r: AccessRequest) => r.app }

  return tab === 'pending' ? (
    <AdminList
      key="pending"
      head={head}
      table="approvals-pending"
      title="App approvals"
      rows={pending}
      noun="requests"
      name={(r) => `${r.name}'s request`}
      search={{ placeholder: 'Search requests', text: (r) => `${r.email} ${r.name} ${r.app}` }}
      columns={[
        who,
        app,
        { id: 'reason', label: 'Reason', muted: true, cell: (r) => r.reason },
        { id: 'requested', label: 'Requested', muted: true, cell: (r) => r.requested },
      ]}
      menu={() => [
        { id: 'approve', label: 'Approve', icon: Check },
        { id: 'deny', label: 'Deny', icon: X },
      ]}
      onMenu={(r, id) => (id === 'approve' ? decide(r, true) : setDenying(r))}
      empty={{ icon: ClipboardCheck, title: 'No pending approvals' }}
    >
      <Confirm
        open={!!denying}
        onClose={() => setDenying(null)}
        tone="removed"
        title={denying ? `Deny ${denying.app} to ${denying.name}?` : 'Deny request'}
        confirmLabel="Deny"
        onConfirm={() => {
          if (denying) decide(denying, false)
          setDenying(null)
        }}
      />
    </AdminList>
  ) : (
    <AdminList
      key="history"
      head={head}
      table="approvals-history"
      title="App approvals"
      rows={history}
      noun="decisions"
      name={(r) => `${r.name}'s request`}
      search={{ placeholder: 'Search requests', text: (r) => `${r.email} ${r.name} ${r.app}` }}
      columns={[
        who,
        app,
        {
          id: 'decision',
          label: 'Decision',
          cell: (r) => <Badge tone={r.decision?.approved ? 'positive' : 'negative'}>{r.decision?.approved ? 'Approved' : 'Denied'}</Badge>,
        },
        { id: 'by', label: 'Decided by', muted: true, cell: (r) => r.decision?.by ?? '—' },
        { id: 'on', label: 'Decided on', muted: true, cell: (r) => r.decision?.on ?? '—' },
      ]}
      empty={{ icon: ClipboardCheck, title: 'No apps approved or denied yet' }}
    />
  )
}
