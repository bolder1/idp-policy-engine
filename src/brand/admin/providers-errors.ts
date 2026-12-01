import { DEFAULT_SENDER_FIELDS } from '../console/sign-in-pages/fields'
import { MAIL } from '../console/sign-in-pages/page-errors'
import type { Sender } from '../console/sign-in-pages/stores'
import type { EmailServer, Gateway, Providers } from './seed3-custom'

/* What the Custom providers page checks before it saves, and its draft's one pure reducer. Kept out of
   providers-page.tsx so that file only exports components. */

export type Channel = 'email' | 'sms' | 'whatsapp'

/** The tab a search result's field is drawn on: the default sender sits on Email. Undefined for any other field. */
export function channelOf(field: string | undefined): Channel | undefined {
  return DEFAULT_SENDER_FIELDS.some((f) => f.key === field) ? 'email' : undefined
}

export type Errors = Record<string, string | null>
const need = (v: string, msg: string) => (v.trim() ? null : msg)
const URL_RE = /^https?:\/\/\S+$/

/* The sender's two values, under the keys the form asks for them by. */
function senderErrors(email: string, name: string, keys: [email: string, name: string]): Errors {
  return {
    [keys[0]]: !MAIL.test(email.trim()) ? 'Enter the sender email.' : null,
    [keys[1]]: need(name, 'Enter the sender name.'),
  }
}

function serverErrors(s: EmailServer, ownSender = true): Errors {
  const oauth = s.auth === 'google' || s.auth === 'office365'
  return {
    clientId: oauth ? need(s.clientId, 'Enter the client ID.') : null,
    clientSecret: oauth ? need(s.clientSecret, 'Enter the client secret.') : null,
    authUrl: s.auth === 'google' ? need(s.authUrl, 'Enter the auth URL.') : null,
    host: need(s.host, 'Enter the host name.'),
    port: !/^\d{1,5}$/.test(s.port.trim()) ? 'Enter a port number, such as 587.' : null,
    username: s.auth !== 'none' ? need(s.username, 'Enter the SMTP username.') : null,
    password: s.auth === 'basic' ? need(s.password, 'Enter the SMTP password.') : null,
    encryption: !s.encryption ? 'Choose an encryption type.' : null,
    ...(ownSender ? senderErrors(s.senderEmail, s.senderName, ['senderEmail', 'senderName']) : {}),
  }
}

/* In the Proposed console the primary server has no sender of its own: the default sender stands for it, and is
   checked on the Email tab whichever gateway is picked. */
export function channelErrors(d: Providers, c: Channel, proposed = false, sender?: Sender): Errors {
  if (c === 'email') {
    const own = proposed && sender ? senderErrors(sender.email, sender.name, ['defaultSenderEmail', 'defaultSenderName']) : {}
    if (d.email.gateway !== 'custom') return own
    const p = serverErrors(d.email.primary, !proposed)
    const s = d.email.secondaryOn ? serverErrors(d.email.secondary) : {}
    return { ...own, ...Object.fromEntries(Object.entries(p).map(([k, v]) => [`p.${k}`, v])), ...Object.fromEntries(Object.entries(s).map(([k, v]) => [`s.${k}`, v])) }
  }
  if (c === 'sms') {
    const s = d.sms
    if (s.gateway !== 'custom') return {}
    return {
      url: !URL_RE.test(s.url.trim()) ? 'Enter a URL that starts with https://' : null,
      username: s.auth === 'basic' ? need(s.username, 'Enter a username.') : null,
      password: s.auth === 'basic' ? need(s.password, 'Enter a password.') : null,
      headerKey: s.auth === 'header' ? need(s.headerKey, 'Enter the header key.') : null,
      headerValue: s.auth === 'header' ? need(s.headerValue, 'Enter the header value.') : null,
      postFields: s.kind !== 'get' && !s.postFields.some((f) => f.key.trim()) ? 'Add at least one post field.' : null,
    }
  }
  const w = d.whatsapp
  const template = w.provider !== 'http'
  let bodyError: string | null = null
  if (w.provider === 'http' && w.method === 'POST' && w.body.trim()) {
    try {
      JSON.parse(w.body)
    } catch {
      bodyError = 'Enter the request body as JSON.'
    }
  }
  return {
    phoneNumberId: w.provider === 'meta' ? need(w.phoneNumberId, 'Enter the phone number ID.') : null,
    accessToken: w.provider === 'meta' ? need(w.accessToken, 'Enter the permanent access token.') : null,
    apiKey: w.provider === '360dialog' ? need(w.apiKey, 'Enter the API key.') : null,
    namespace: w.provider === '360dialog' ? need(w.namespace, 'Enter the namespace.') : null,
    bspToken: w.provider === 'interakt' ? need(w.bspToken, 'Enter the BSP authorization token.') : null,
    templateName: template ? need(w.templateName, 'Enter the template name.') : null,
    languageCode: template ? need(w.languageCode, 'Enter the language code.') : null,
    endpoint: w.provider === 'http' && !URL_RE.test(w.endpoint.trim()) ? 'Enter a URL that starts with https://' : null,
    body: bodyError,
  }
}

export const hasError = (e: Errors) => Object.values(e).some(Boolean)

/* One draft holds the gateways and, in the Proposed console, the tenant's default sender, so one Save, one Cancel and
   one leave guard cover both. */
export interface Draft {
  providers: Providers
  sender: Sender
}

/** Whether the draft holds unsaved changes. Today saves the gateways only, so only they count there; a sender edited in
    Proposed before a Console flip must not hold Today's save bar open. */
export function draftDirty(d: Draft, saved: Draft, proposed: boolean): boolean {
  return proposed ? JSON.stringify(d) !== JSON.stringify(saved) : JSON.stringify(d.providers) !== JSON.stringify(saved.providers)
}

/* Picking a gateway leaves the default sender as it is, whichever gateway is picked. */
export function switchGateway(d: Draft, g: Gateway): Draft {
  return { providers: { ...d.providers, email: { ...d.providers.email, gateway: g } }, sender: d.sender }
}

