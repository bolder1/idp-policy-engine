import { motion } from 'motion/react'
import { Check, Fingerprint, KeyRound } from 'lucide-react'

import { PRESS, PRESS_T, isPressing, isScanning, usePlay } from '../play-state'
import { SIGN_IN_DOMAIN, type Sheet } from '../script'

/* -----------------------------------------------------------------------------
   The browser's own dialogs, drawn as the browser draws them (scenes page,
   round 2). The certificate picker follows Chromium's: "Select a
   certificate", the site it is for, a table of Subject, Issuer and Serial,
   and OK only once a row is picked (chromium certificate_selector.cc). The
   passkey dialog shows the account the passkey belongs to and the system's
   fingerprint prompt, with Cancel.

   Only what is inside the sheet changes; today's scrim and slide stay.
   -------------------------------------------------------------------------- */

export function SheetBodyV2({ sheet }: { sheet: Sheet }) {
  return sheet.kind === 'passkey' ? <PasskeyV2 account={sheet.account} done={sheet.done} /> : <CertificateV2 person={sheet.person} chosen={sheet.chosen} />
}

function PasskeyV2({ account, done }: { account: string; done: boolean }) {
  const p = usePlay()
  const scanning = isScanning(p, 'sheet') && !p.reduced
  const read = done && !isScanning(p, 'sheet')
  return (
    <div className="tps2 tps2--passkey">
      <span className="tps2__head">
        <span className="tps2__appmark">
          <KeyRound size={11} strokeWidth={2.2} />
        </span>
        <span className="tps2__headtext">
          <b>Use your passkey</b>
          <span>{SIGN_IN_DOMAIN}</span>
        </span>
      </span>
      {account && (
        <span className="tps2__acct">
          <span className="tps2__avatar">{account.slice(0, 1).toUpperCase()}</span>
          <span className="tps2__acctname">{account}</span>
        </span>
      )}
      <span className={`tps2__touch${read ? ' is-done' : ''}`}>
        {scanning && (
          <motion.span
            key={p.key}
            className="tps2__ring"
            initial={{ opacity: 0.6, scale: 0.85 }}
            animate={{ opacity: 0, scale: 1.6 }}
            transition={{ duration: 0.9, repeat: 1, ease: 'easeOut' }}
          />
        )}
        {read ? <Check size={18} strokeWidth={2.8} /> : <Fingerprint size={22} strokeWidth={1.6} />}
      </span>
      <span className="tps2__hint">{read ? 'Verified' : 'Touch ID'}</span>
      <span className="tps2__btns">
        <span className="tps2__btn">Cancel</span>
      </span>
    </div>
  )
}

function CertificateV2({ person, chosen }: { person: string; chosen: boolean }) {
  const p = usePlay()
  const pressing = isPressing(p, 'sheet')
  const on = chosen || pressing
  return (
    <div className="tps2 tps2--cert">
      <b className="tps2__title">Select a certificate</b>
      <span className="tps2__sub">Select a certificate to authenticate yourself to {SIGN_IN_DOMAIN}</span>
      <span className="tps2__table" role="presentation">
        <span className="tps2__row is-head">
          <span>Subject</span>
          <span>Issuer</span>
          <span>Serial</span>
        </span>
        <span className={`tps2__row${on ? ' is-on' : ''}`}>
          <span>{person}</span>
          <span>Company CA</span>
          <span>4A2F91</span>
        </span>
      </span>
      <span className="tps2__btns">
        <span className="tps2__btn">Cancel</span>
        <motion.span
          key={pressing ? p.key : 'still'}
          className={`tps2__btn is-ok${on ? '' : ' is-off'}`}
          initial={false}
          animate={pressing && !p.reduced ? PRESS : { scale: 1 }}
          transition={PRESS_T}
        >
          OK
        </motion.span>
      </span>
    </div>
  )
}
