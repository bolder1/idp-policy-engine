import { shows } from '../../rollout'

/* -----------------------------------------------------------------------------
   THEN'S ADD-ONS: Device risk and Email (rollout `thenAddons`; owner, 28 Nov 2026:
   "a better name and tooltip … what these two settings actually do, why it
   appears", then "I don't like the box style … rethink that as well").

   Each is a settings row in Then, not an outlined box: a hairline above, the
   name and an ⓘ that says what it does and why it is here, the switch at the
   end. On, its settings hang under the name with no frame of their own.
   -------------------------------------------------------------------------- */

export const THEN_ADDONS: boolean = shows('thenAddons')

export const RISK_ADDON = {
  name: THEN_ADDONS ? 'Device risk check' : 'Device risk',
  tip: 'Shown because this rule checks a device profile. At sign-in the device gets a risk score from 0 to 100: a low score gets this rule’s result, the middle band gets the step you pick, and a high score is denied.',
}

export const EMAIL_ADDON = {
  name: THEN_ADDONS ? 'Email notification' : 'Email',
  tip: 'Sends an email each time a sign-in matches this rule: to the user, the admins or both. Admins can get each alert or a daily summary.',
}

/** Deny's screen, in the same row (owner, 28 Nov 2026: "treat it the same way as we do for the email notification"). */
export const DENY_ADDON_TIP = 'What people see when this rule denies their sign-in. It uses your default screen until you edit it for this rule.'

/** The section's extra class: the flat row under `thenAddons`, the outlined box elsewhere. */
export const ADDON_CLASS = THEN_ADDONS ? ' bb__addon' : ''
