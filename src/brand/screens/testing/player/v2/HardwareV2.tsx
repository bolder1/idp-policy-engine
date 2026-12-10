import { motion } from 'motion/react'
import { Check, Fingerprint } from 'lucide-react'

import { isPressing, isScanning, usePlay } from '../play-state'

/* -----------------------------------------------------------------------------
   The things a person holds, drawn as the things (scenes page, round 2,
   owner 10 Dec 2026). The proportions are the makers' own:

   - Security key: YubiKey 5 NFC, 18 × 45 mm, a gold touch contact on every
     key, the USB plug at one end and the key-ring hole at the other
     (Yubico, YubiKey 5 NFC product page; developer hardware guide).
   - Token: RSA SecurID SID700 key fob, 68.6 × 20 mm; six digits on its LCD
     and "a stack of six ticks on the left side of the display" that go as
     the code's time runs out (RSA technical specs; LLNL token FAQ).
   - Smart card: ID-1, 85.6 × 54 mm, gold contact pad (ISO 7816), going
     chip first into a desk reader.

   Same scene data and play state as today's drawings, so every film plays
   through them unchanged. Motion owns every move; hardware-v2.css only
   places and colours.
   -------------------------------------------------------------------------- */

/** The key fob: a grey body, the ring at its end, the LCD with the code and its six ticks. */
export function TokenFobV2({ label, code }: { label: string; code: string }) {
  const { reduced } = usePlay()
  return (
    <div className="tph2 tph2--fob">
      <span className="tph2__fobring" />
      <span className="tph2__fobbody">
        <span className="tph2__lcd">
          <span className="tph2__ticks" aria-hidden>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              /* The top two go while the code is on show, as a minute runs down. */
              <motion.span
                key={i}
                className="tph2__tick"
                initial={false}
                animate={{ opacity: i < 2 ? 0 : 1 }}
                transition={{ duration: reduced ? 0 : 0.2, delay: reduced ? 0 : 0.8 + (1 - i) * 1.1 }}
              />
            ))}
          </span>
          <span className="tph2__lcdcode">{code}</span>
        </span>
        <span className="tph2__foblabel">{label}</span>
      </span>
    </div>
  )
}

/** The security key, upright: the plug, the black body, the gold disc to touch, the ring hole. */
export function SecurityKeyV2({ touched }: { touched: boolean }) {
  const p = usePlay()
  const pressing = isPressing(p, 'key') && !p.reduced
  return (
    <div className="tph2 tph2--key">
      <span className="tph2__plug">
        <span className="tph2__plughole" />
        <span className="tph2__plughole" />
      </span>
      <span className="tph2__keybody">
        <span className={`tph2__disc${touched ? ' is-on' : ''}`}>
          {/* The light in the disc: off, then lit while the key is touched. */}
          <span className="tph2__discmark" />
          {pressing && (
            <motion.span
              key={p.key}
              className="tph2__discglow"
              initial={{ opacity: 0.7, scale: 0.8 }}
              animate={{ opacity: 0, scale: 2.1 }}
              transition={{ duration: 0.55, ease: 'easeOut' }}
            />
          )}
        </span>
        <span className="tph2__ringhole" />
      </span>
    </div>
  )
}

/** The card, upright and chip first, over its reader; in, it sinks into the slot and the light turns green. */
export function SmartCardV2({ inserted, person }: { inserted: boolean; person: string }) {
  const { reduced } = usePlay()
  return (
    <div className="tph2 tph2--card">
      <span className="tph2__cardwell">
        <motion.span
          className="tph2__card"
          initial={false}
          animate={{ y: inserted ? 62 : 0 }}
          transition={{ duration: reduced ? 0 : 0.42, ease: [0.4, 0, 0.2, 1] }}
        >
          <span className="tph2__cardband" />
          <span className="tph2__cardphoto" />
          <span className="tph2__cardname">{person}</span>
          <span className="tph2__chip">
            <span />
            <span />
            <span />
            <span />
            <span />
            <span />
          </span>
        </motion.span>
      </span>
      <span className="tph2__reader">
        <span className="tph2__slot" />
        <span className={`tph2__led${inserted ? ' is-on' : ''}`} />
      </span>
    </div>
  )
}

/** A desk fingerprint reader: the dark body, the lit glass, the finger's pulse, the tick once read. */
export function FingerprintReaderV2({ read }: { read: boolean }) {
  const p = usePlay()
  const scanning = isScanning(p, 'reader') && !p.reduced
  const done = read && !isScanning(p, 'reader')
  return (
    <div className="tph2 tph2--reader">
      <span className={`tph2__glass${done ? ' is-done' : ''}`}>
        {scanning && (
          <motion.span
            key={p.key}
            className="tph2__scanglow"
            initial={{ opacity: 0.7, scale: 0.85 }}
            animate={{ opacity: 0, scale: 1.4 }}
            transition={{ duration: 0.9, ease: 'easeOut' }}
          />
        )}
        {done ? <Check size={22} strokeWidth={3} /> : <Fingerprint size={34} strokeWidth={1.3} />}
      </span>
      <span className={`tph2__readerled${done ? ' is-on' : ''}`} />
    </div>
  )
}
