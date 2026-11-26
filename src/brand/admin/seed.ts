import { collection, record } from './collection'

/* -----------------------------------------------------------------------------
   Seed data for the copied admin pages, in the showcase tenant's own people and applications (showcase-seed.ts), so
   the pages agree with the rest of the console. Where the live tenant was empty when it was read (MFA agents, inline
   hooks, approvals), the columns and rows are inferred from the add forms, as the owner chose (26 Nov 2026).
   -------------------------------------------------------------------------- */

/* --- User profile fields ---------------------------------------------------------------------------------------- */

export type ProfileFieldType = 'text' | 'dropdown' | 'radio' | 'checkbox' | 'date' | 'toggle'
export const PROFILE_FIELD_TYPES: { value: ProfileFieldType; label: string }[] = [
  { value: 'text', label: 'Text box' },
  { value: 'dropdown', label: 'Dropdown' },
  { value: 'radio', label: 'Radio button' },
  { value: 'checkbox', label: 'Checkbox' },
  { value: 'date', label: 'Date picker' },
  { value: 'toggle', label: 'Toggle' },
]

export interface ProfileField {
  id: string
  name: string
  type: ProfileFieldType
  /** The console's own fields: kept, renamed never, deleted never. */
  builtIn: boolean
  /** Choices, for a dropdown or a radio button. */
  options: string[]
  defaultValue: string
  required: boolean
  onSignUp: boolean
  onProfile: boolean
  readOnlyOnSignUp: boolean
  readOnlyOnProfile: boolean
  /** A password box, for the built-in Password field only. */
  secret?: boolean
}

const builtIn = (id: string, name: string, onSignUp: boolean, secret = false): ProfileField => ({
  id,
  name,
  type: 'text',
  builtIn: true,
  options: [],
  defaultValue: '',
  required: onSignUp,
  onSignUp,
  onProfile: true,
  readOnlyOnSignUp: false,
  readOnlyOnProfile: false,
  ...(secret ? { secret } : {}),
})

export const profileFields = collection<ProfileField>('pf', [
  builtIn('pf-username', 'Username and email', true),
  builtIn('pf-first', 'First name', true),
  builtIn('pf-last', 'Last name', true),
  builtIn('pf-phone', 'Phone number', false),
  builtIn('pf-password', 'Password', true, true),
  builtIn('pf-groups', 'Groups', false),
  {
    id: 'pf-employee-id',
    name: 'Employee ID',
    type: 'text',
    builtIn: false,
    options: [],
    defaultValue: '',
    required: true,
    onSignUp: true,
    onProfile: true,
    readOnlyOnSignUp: false,
    readOnlyOnProfile: true,
  },
  {
    id: 'pf-department',
    name: 'Department',
    type: 'dropdown',
    builtIn: false,
    options: ['Engineering', 'Finance', 'HR', 'Sales'],
    defaultValue: 'Engineering',
    required: false,
    onSignUp: true,
    onProfile: true,
    readOnlyOnSignUp: false,
    readOnlyOnProfile: false,
  },
  {
    id: 'pf-cost-center',
    name: 'Cost center',
    type: 'text',
    builtIn: false,
    options: [],
    defaultValue: '',
    required: false,
    onSignUp: false,
    onProfile: true,
    readOnlyOnSignUp: false,
    readOnlyOnProfile: true,
  },
])

/* --- Group custom fields and group membership fields ----------------------------------------------------------------- */

export type GroupFieldType = 'text' | 'dropdown' | 'checkbox'
export const GROUP_FIELD_TYPES: { value: GroupFieldType; label: string }[] = [
  { value: 'text', label: 'Text box' },
  { value: 'dropdown', label: 'Dropdown' },
  { value: 'checkbox', label: 'Checkbox' },
]

export interface GroupField {
  id: string
  name: string
  type: GroupFieldType
  options: string[]
}

export const groupFields = collection<GroupField>('gf', [
  { id: 'gf-region', name: 'Region', type: 'dropdown', options: ['APAC', 'EMEA', 'Americas'] },
  { id: 'gf-cost-center', name: 'Cost center', type: 'text', options: [] },
])

/** The live console allows twenty membership fields ("0 of 20 fields added"). */
export const MEMBERSHIP_FIELD_LIMIT = 20

export const membershipFields = collection<GroupField>('mf', [
  { id: 'mf-team-lead', name: 'Team lead', type: 'checkbox', options: [] },
  { id: 'mf-access-level', name: 'Access level', type: 'dropdown', options: ['Viewer', 'Editor', 'Owner'] },
])

/* --- Auto assign group rules: one profile attribute matched to one group attribute ------------------------------------ */

export const autoAssign = record<{ profileField: string; groupField: string }>({ profileField: 'pf-department', groupField: '' })

/* --- Manage shared identity ------------------------------------------------------------------------------------------- */

export interface SharedIdentity {
  id: string
  /** The shared account. */
  email: string
  firstName: string
  lastName: string
  /** The people who sign in as it. */
  sharedWith: string[]
}

export const sharedIdentities = collection<SharedIdentity>('si', [
  { id: 'si-1', email: 'payroll.desk@mo.com', firstName: 'Payroll', lastName: 'Desk', sharedWith: ['kavya.m@mo.com', 'neha.k@mo.com'] },
])

/* --- Add custom scopes ------------------------------------------------------------------------------------------------ */

export interface Scope {
  id: string
  name: string
}

export const scopes = collection<Scope>('sc', [
  { id: 'sc-1', name: 'read:reports' },
  { id: 'sc-2', name: 'write:tickets' },
  { id: 'sc-3', name: 'profile.extended' },
])

/* --- Inline hooks ----------------------------------------------------------------------------------------------------- */

export type HookEvent = 'sso-response' | 'self-service'
export const HOOK_EVENTS: { value: HookEvent; label: string }[] = [
  { value: 'sso-response', label: 'Modify SSO response' },
  { value: 'self-service', label: 'Self service console' },
]
export const HTTP_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const
export type HttpMethod = (typeof HTTP_METHODS)[number]
export type HookAuth = 'none' | 'header' | 'basic'

export interface InlineHook {
  id: string
  active: boolean
  event: HookEvent
  app: string
  name: string
  url: string
  method: HttpMethod
  auth: HookAuth
  authField: string
  authSecret: string
  username: string
  password: string
  headers: { key: string; value: string }[]
}

export const inlineHooks = collection<InlineHook>('ih', [
  {
    id: 'ih-1',
    active: true,
    event: 'sso-response',
    app: 'HRMS',
    name: 'Add employee grade to SAML',
    url: 'https://hooks.mo.com/hrms/grade',
    method: 'POST',
    auth: 'header',
    authField: 'X-Api-Key',
    authSecret: 'hk_live_7f3a91c2',
    username: '',
    password: '',
    headers: [{ key: 'Content-Type', value: 'application/json' }],
  },
  {
    id: 'ih-2',
    active: false,
    event: 'self-service',
    app: 'Dropbox',
    name: 'Notify IT on profile change',
    url: 'https://hooks.mo.com/it/profile',
    method: 'PUT',
    auth: 'none',
    authField: '',
    authSecret: '',
    username: '',
    password: '',
    headers: [],
  },
])

/* --- App approvals ---------------------------------------------------------------------------------------------------- */

export interface AccessRequest {
  id: string
  email: string
  name: string
  app: string
  reason: string
  requested: string
  decision?: { approved: boolean; by: string; on: string }
}

export const accessRequests = collection<AccessRequest>('ar', [
  { id: 'ar-1', email: 'rahul.v@mo.com', name: 'Rahul Verma', app: 'Dropbox', reason: 'Share files with a client', requested: 'Nov 26, 2026, 09:12' },
  { id: 'ar-2', email: 'emily.c@mo.com', name: 'Emily Carter', app: 'HRMS', reason: 'Update team leave records', requested: 'Nov 25, 2026, 16:40' },
  { id: 'ar-3', email: 'leo.f@ext.com', name: 'Leo Fernandes', app: 'Microsoft Outlook', reason: 'Join the project mailing list', requested: 'Nov 25, 2026, 11:03' },
  {
    id: 'ar-4',
    email: 'maya.i@mo.com',
    name: 'Maya Iyer',
    app: 'HRMS',
    reason: 'Finance reporting',
    requested: 'Nov 22, 2026, 10:20',
    decision: { approved: true, by: 'kavya.m@mo.com', on: 'Nov 22, 2026, 14:05' },
  },
  {
    id: 'ar-5',
    email: 'james.w@mo.com',
    name: 'James Whitfield',
    app: 'Dropbox',
    reason: 'Personal backups',
    requested: 'Nov 20, 2026, 08:47',
    decision: { approved: false, by: 'kavya.m@mo.com', on: 'Nov 20, 2026, 09:30' },
  },
])

/* --- MFA agents ------------------------------------------------------------------------------------------------------- */

export interface AgentDevice {
  id: string
  host: string
  user: string
  os: string
  version: string
  online: boolean
  updated: string
}

export const agentDevices = collection<AgentDevice>('ag', [
  { id: 'ag-1', host: 'FIN-LT-0142', user: 'maya.i@mo.com', os: 'Windows 11', version: '4.2.1', online: true, updated: 'Nov 26, 2026, 08:55' },
  { id: 'ag-2', host: 'HR-LT-0031', user: 'kavya.m@mo.com', os: 'Windows 11', version: '4.2.1', online: true, updated: 'Nov 26, 2026, 08:41' },
  { id: 'ag-3', host: 'SALES-MB-007', user: 'aisha.k@mo.com', os: 'macOS 15', version: '4.1.0', online: false, updated: 'Nov 24, 2026, 17:12' },
  { id: 'ag-4', host: 'ENG-WS-0210', user: 'leo.f@ext.com', os: 'Ubuntu 24.04', version: '4.2.0', online: true, updated: 'Nov 26, 2026, 07:30' },
])

export interface AgentEvent {
  id: string
  event: string
  host: string
  user: string
  created: string
}

export const agentEvents = collection<AgentEvent>('ae', [
  { id: 'ae-1', event: 'Agent registered', host: 'ENG-WS-0210', user: 'leo.f@ext.com', created: 'Nov 26, 2026, 07:30' },
  { id: 'ae-2', event: 'MFA passed', host: 'FIN-LT-0142', user: 'maya.i@mo.com', created: 'Nov 26, 2026, 08:55' },
  { id: 'ae-3', event: 'MFA failed', host: 'SALES-MB-007', user: 'aisha.k@mo.com', created: 'Nov 24, 2026, 17:11' },
  { id: 'ae-4', event: 'Agent updated', host: 'HR-LT-0031', user: 'kavya.m@mo.com', created: 'Nov 23, 2026, 10:02' },
])

/* --- Saved cards ------------------------------------------------------------------------------------------------------ */

export interface SavedCard {
  id: string
  brand: string
  last4: string
  holder: string
  expires: string
  isDefault: boolean
}

export const savedCards = collection<SavedCard>('cd', [
  { id: 'cd-1', brand: 'Visa', last4: '4242', holder: 'Kavya Menon', expires: '08/28', isDefault: true },
])
