import { useState } from 'react'
import { CreditCard, Download, KeyRound, Receipt } from 'lucide-react'

import { Badge, Button, Drawer, Tabs } from '../kit'
import { EmptyState } from '../empty'
import { PageHead } from '../Shell'
import { useBrand } from '../store'
import { LICENSE, PAYMENTS, RELEASES } from './seed2'

/* -----------------------------------------------------------------------------
   License > View licenses (the live "Manage License", read 26 Nov 2026): Premium license and Releases and downloads.
   The live head has three orange buttons; one orange per view keeps Make payment orange and the other two secondary.
   Payment and top-up flows are outside the prototype, so those buttons say so.
   -------------------------------------------------------------------------- */

type LicenseTab = 'premium' | 'releases'

/** The tabs, toolbar, table and keys drawer without the page head: Today's page and the Proposed Settings both draw it.
 *  `embedded` (the Proposed Settings page, whose save bar holds the one orange button): Make payment is secondary too. */
export function LicensesBody({ embedded = false }: { embedded?: boolean } = {}) {
  const store = useBrand()
  const [tab, setTab] = useState<LicenseTab>('premium')
  const [keys, setKeys] = useState(false)
  const outside = (what: string) => store.showToast(`${what} is not part of this prototype.`)

  return (
    <>
      <div className="btoolbar bbar">
        <div className="bbar__left">
          <Tabs
            className="bx-tabs--line"
            name="License"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'premium', label: 'Premium license' },
              { value: 'releases', label: 'Releases and downloads' },
            ]}
          />
        </div>
        <div className="bbar__right">
          <Button variant="secondary" icon={Receipt} onClick={() => outside('Top up transactions')}>
            Top up transactions
          </Button>
          <Button variant="secondary" icon={KeyRound} onClick={() => setKeys(true)}>
            View license keys
          </Button>
          <Button variant={embedded ? 'secondary' : 'brand'} icon={CreditCard} onClick={() => outside('Making a payment')}>
            Make payment
          </Button>
        </div>
      </div>

      {tab === 'premium' ? (
        <>
          <div className="btable-wrap">
            <div className="btable__scroll">
              <table className="btable">
                <thead>
                  <tr>
                    {['License type', 'Purchase date', 'License expiry date', 'Instances', 'Subsites', 'SP / IdP', 'Users', 'SMS', 'Email'].map((h) => (
                      <th key={h} scope="col">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>
                      <Badge tone="info">{LICENSE.type}</Badge>
                    </td>
                    {[LICENSE.purchased, LICENSE.expires, LICENSE.instances, LICENSE.subsites, LICENSE.spIdp, LICENSE.users, LICENSE.sms, LICENSE.email].map((v, i) => (
                      <td key={i} className="u-muted">
                        {v}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <h2 className="badm__section">Payment history</h2>
          <div className="btable-wrap">
            <div className="btable__scroll">
              <table className="btable">
                <thead>
                  <tr>
                    {['Payment plan', 'Description', 'Amount', 'Transaction date', 'Transaction status', 'Action'].map((h) => (
                      <th key={h} scope="col" className={h === 'Action' ? 'btable__actions btable__col-actions' : undefined}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {PAYMENTS.map((p) => (
                    <tr key={p.id}>
                      <td>{p.plan}</td>
                      <td className="u-muted">{p.description}</td>
                      <td className="u-muted">{p.amount}</td>
                      <td className="u-muted">{p.date}</td>
                      <td>
                        <Badge tone={p.status === 'Success' ? 'positive' : p.status === 'Failed' ? 'negative' : 'notice'}>{p.status}</Badge>
                      </td>
                      <td className="btable__actions">
                        {p.status === 'Success' && (
                          <Button variant="link" icon={Download} onClick={() => store.showToast(`Invoice for ${p.plan} downloaded.`)}>
                            Invoice
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : RELEASES.length === 0 ? (
        <EmptyState icon={Download} title="No releases yet" />
      ) : (
        <div className="btable-wrap">
          <div className="btable__scroll">
            <table className="btable">
              <thead>
                <tr>
                  <th scope="col">License</th>
                  <th scope="col">Expiry date</th>
                  <th scope="col" className="btable__actions btable__col-actions">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody>
                {RELEASES.map((r) => (
                  <tr key={r.id}>
                    <td>{r.license}</td>
                    <td className="u-muted">{r.expires}</td>
                    <td className="btable__actions">
                      <Button variant="link" icon={Download} onClick={() => store.showToast(`${r.license} download started.`)}>
                        Download
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Drawer open={keys} onClose={() => setKeys(false)} title="License keys" width={480}>
        <dl className="badm__facts">
          {RELEASES.map((r, i) => (
            <div key={r.id}>
              <dt>{r.license}</dt>
              <dd className="badm__mono">{`MO-${(4821 + i * 113).toString(16).toUpperCase()}-XXXX-XXXX-${(7391 - i * 57).toString(16).toUpperCase()}`}</dd>
            </div>
          ))}
        </dl>
      </Drawer>
    </>
  )
}

export function LicensesPage() {
  return (
    <div className="bpage badm">
      <PageHead title="Manage license" />
      <LicensesBody />
    </div>
  )
}
