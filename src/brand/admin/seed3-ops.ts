import { collection, record } from './collection'

/* -----------------------------------------------------------------------------
   Round 3 seed data for Rules, Workflows, Trusted devices, MDM configuration and Settings (live console read 26 Nov
   2026, docs/research/admin-pages-26-nov/ A §4, §6, §7 and B §6, §7), in the showcase tenant's people, groups and apps.
   Every key and secret here is a placeholder: nothing is a real credential.
   -------------------------------------------------------------------------- */

/* --- Rules (live "Automation Rules") ------------------------------------------------------------------------------- */

export type RuleTrigger = 'create' | 'update'
export const RULE_TRIGGERS: { value: RuleTrigger; label: string }[] = [
  { value: 'create', label: 'Create user' },
  { value: 'update', label: 'Update user' },
]

/** The attributes a trigger query and a transformation read: the live "Select Attribute" list. */
export const RULE_ATTRIBUTES = ['Email', 'Username', 'Phone', 'First name', 'Last name', 'Alternate email', 'Source identifier'] as const

/* The trigger query's operators. INFERRED: the live editor's operator list was not read. Its one saved query read
   `Username ne "<value>"`, a SCIM filter operator, so the others are SCIM's commonest: eq, ne, co, sw. */
export type QueryOp = 'eq' | 'ne' | 'co' | 'sw'
export const QUERY_OPS: { value: QueryOp; label: string; mark: string }[] = [
  { value: 'eq', label: 'Equals', mark: '=' },
  { value: 'ne', label: 'Not equals', mark: '!=' },
  { value: 'co', label: 'Contains', mark: 'contains' },
  { value: 'sw', label: 'Starts with', mark: 'starts with' },
]

export interface QueryTerm {
  attr: string
  op: QueryOp
  value: string
}

export type RuleActionKind = 'group-assign' | 'group-deassign' | 'role-assign' | 'role-deassign' | 'transform'
export const RULE_ACTIONS: { value: RuleActionKind; label: string }[] = [
  { value: 'group-assign', label: 'Group assignment' },
  { value: 'group-deassign', label: 'Group deassignment' },
  { value: 'role-assign', label: 'Role assignment' },
  { value: 'role-deassign', label: 'Role deassignment' },
  { value: 'transform', label: 'User attribute transformation' },
]

/* The roles an action assigns. INFERRED: the live Action items picker was read for its place, not its list. */
export const ROLES = ['Admin', 'Help desk', 'Manager', 'Member', 'Read only'] as const

/* What a transformation does to the attribute. INFERRED: the live fields after "Select Attribute" were not read. */
export type TransformOp = 'lower' | 'upper' | 'trim' | 'set'
export const TRANSFORMS: { value: TransformOp; label: string }[] = [
  { value: 'lower', label: 'Change to lower case' },
  { value: 'upper', label: 'Change to upper case' },
  { value: 'trim', label: 'Trim spaces' },
  { value: 'set', label: 'Set a value' },
]

export interface RuleAction {
  id: string
  kind: RuleActionKind
  /** Group names for the group actions, role names for the role ones. */
  items: string[]
  attr?: string
  transform?: TransformOp
  value?: string
}

export interface AutoRule {
  id: string
  name: string
  active: boolean
  trigger: RuleTrigger
  query: QueryTerm[]
  actions: RuleAction[]
}

export const autoRules = collection<AutoRule>('rule', [
  {
    id: 'rule-1',
    name: 'Contractors to the Contractors group',
    active: true,
    trigger: 'create',
    query: [{ attr: 'Email', op: 'co', value: '@ext.com' }],
    actions: [
      { id: 'a1', kind: 'group-assign', items: ['Contractors'] },
      { id: 'a2', kind: 'role-assign', items: ['Read only'] },
    ],
  },
  {
    id: 'rule-2',
    name: 'Lower-case new emails',
    active: true,
    trigger: 'create',
    query: [{ attr: 'Username', op: 'ne', value: 'admin' }],
    actions: [{ id: 'a1', kind: 'transform', items: [], attr: 'Email', transform: 'lower' }],
  },
  {
    id: 'rule-3',
    name: 'HR managers',
    active: false,
    trigger: 'update',
    query: [
      { attr: 'Email', op: 'sw', value: 'kavya' },
      { attr: 'Source identifier', op: 'eq', value: 'HRMS' },
    ],
    actions: [
      { id: 'a1', kind: 'group-assign', items: ['Human Resources'] },
      { id: 'a2', kind: 'role-assign', items: ['Manager'] },
    ],
  },
])

/* --- Workflows ------------------------------------------------------------------------------------------------------- */

/* The builder is INFERRED: the live canvas opens only after a workflow is created, so it was not read. The triggers
   lean on the live "Workflow" email-template group (dormant users, password expiry) and the App approvals page. */
export type WorkflowTrigger = 'user-created' | 'user-updated' | 'app-request' | 'password-expiry' | 'dormant'
export const WORKFLOW_TRIGGERS: { value: WorkflowTrigger; label: string }[] = [
  { value: 'user-created', label: 'User is created' },
  { value: 'user-updated', label: 'User is updated' },
  { value: 'app-request', label: 'User requests app access' },
  { value: 'password-expiry', label: 'Password is about to expire' },
  { value: 'dormant', label: 'User is dormant' },
]

export type StepKind = 'approval' | 'assign-group' | 'send-email' | 'wait'
export const STEP_KINDS: { value: StepKind; label: string }[] = [
  { value: 'approval', label: 'Send approval' },
  { value: 'assign-group', label: 'Assign group' },
  { value: 'send-email', label: 'Send email' },
  { value: 'wait', label: 'Wait' },
]

export const EMAIL_TEMPLATES = ['Welcome email', 'Access approved', 'Access denied', 'Password expiry reminder', 'Dormant account notice'] as const

export interface WorkflowStep {
  id: string
  kind: StepKind
  /** The approver's email, the group, or the email template, by kind. Unused by Wait. */
  target: string
  /** Wait's length, in days. */
  days: number
}

export interface Workflow {
  id: string
  name: string
  description: string
  active: boolean
  trigger: WorkflowTrigger
  steps: WorkflowStep[]
  updated: string
}

export const workflows = collection<Workflow>('wf', [
  {
    id: 'wf-1',
    name: 'Dropbox access request',
    description: 'A manager approves Dropbox access before the user is added to the group.',
    active: true,
    trigger: 'app-request',
    steps: [
      { id: 's1', kind: 'approval', target: 'kavya.m@mo.com', days: 1 },
      { id: 's2', kind: 'assign-group', target: 'Employees', days: 1 },
      { id: 's3', kind: 'send-email', target: 'Access approved', days: 1 },
    ],
    updated: 'Nov 24, 2026, 11:20',
  },
  {
    id: 'wf-2',
    name: 'Dormant account clean-up',
    description: 'Warns a dormant user, then waits a week.',
    active: false,
    trigger: 'dormant',
    steps: [
      { id: 's1', kind: 'send-email', target: 'Dormant account notice', days: 1 },
      { id: 's2', kind: 'wait', target: '', days: 7 },
    ],
    updated: 'Nov 19, 2026, 16:05',
  },
])

export type ExecStatus = 'success' | 'running' | 'failed' | 'waiting'
export const EXEC_STATUS: { value: ExecStatus; label: string }[] = [
  { value: 'success', label: 'Success' },
  { value: 'running', label: 'In progress' },
  { value: 'failed', label: 'Failed' },
  { value: 'waiting', label: 'Waiting for approval' },
]

export interface Execution {
  id: string
  workflow: string
  user: string
  status: ExecStatus
  started: string
}

export const executions = collection<Execution>('ex', [
  { id: 'ex-1', workflow: 'Dropbox access request', user: 'neha.k@mo.com', status: 'waiting', started: 'Nov 26, 2026, 09:12' },
  { id: 'ex-2', workflow: 'Dropbox access request', user: 'aisha.k@mo.com', status: 'success', started: 'Nov 25, 2026, 15:40' },
  { id: 'ex-3', workflow: 'Dropbox access request', user: 'leo.f@ext.com', status: 'failed', started: 'Nov 25, 2026, 10:03' },
  { id: 'ex-4', workflow: 'Dormant account clean-up', user: 'james.w@mo.com', status: 'running', started: 'Nov 24, 2026, 08:00' },
  { id: 'ex-5', workflow: 'Dormant account clean-up', user: 'emily.c@mo.com', status: 'success', started: 'Nov 17, 2026, 08:00' },
])

/* --- Trusted devices (live "Device Management") ---------------------------------------------------------------------- */

/* Columns INFERRED from the upload's fields (device name, user email, MAC address) plus status and enrolment date:
   the live tenant had no devices. */
export interface TrustedDevice {
  id: string
  name: string
  email: string
  mac: string
  enrolled: boolean
  /** Empty while pending. */
  enrolledOn: string
}

export const trustedDevices = collection<TrustedDevice>('td', [
  { id: 'td-1', name: 'KAVYA-LT-0412', email: 'kavya.m@mo.com', mac: '3C:22:FB:41:9A:07', enrolled: true, enrolledOn: 'Nov 12, 2026' },
  { id: 'td-2', name: 'MAYA-MBP', email: 'maya.i@mo.com', mac: 'A4:83:E7:0C:52:1D', enrolled: true, enrolledOn: 'Nov 14, 2026' },
  { id: 'td-3', name: 'ENG-WS-118', email: 'tanmay.j@mo.com', mac: '00:1B:63:84:45:E6', enrolled: true, enrolledOn: 'Nov 18, 2026' },
  { id: 'td-4', name: 'SALES-LT-0207', email: 'aisha.k@mo.com', mac: 'F0:18:98:3A:6B:C2', enrolled: false, enrolledOn: '' },
  { id: 'td-5', name: 'LEO-EXT-LT', email: 'leo.f@ext.com', mac: '8C:85:90:11:D4:7F', enrolled: false, enrolledOn: '' },
  { id: 'td-6', name: 'KAVYA-PH', email: 'kavya.m@mo.com', mac: '5C:F9:38:A2:10:4B', enrolled: true, enrolledOn: 'Nov 20, 2026' },
])

export interface DeviceAudit {
  id: string
  /** Who or what: a user's email on User audit, the device on Agent audit. */
  subject: string
  event: string
  detail: string
  created: string
  /** Days before today, for the Created at filter. */
  age: number
}

export const userAudits = collection<DeviceAudit>('ua', [
  { id: 'ua-1', subject: 'kavya.m@mo.com', event: 'Device enrolled', detail: 'KAVYA-PH', created: 'Nov 20, 2026, 10:41', age: 6 },
  { id: 'ua-2', subject: 'tanmay.j@mo.com', event: 'Device enrolled', detail: 'ENG-WS-118', created: 'Nov 18, 2026, 09:15', age: 8 },
  { id: 'ua-3', subject: 'jaspreet.t@mo.com', event: 'Pre-approved devices uploaded', detail: '2 devices', created: 'Nov 16, 2026, 17:02', age: 10 },
  { id: 'ua-4', subject: 'maya.i@mo.com', event: 'Device enrolled', detail: 'MAYA-MBP', created: 'Nov 14, 2026, 12:30', age: 12 },
  { id: 'ua-5', subject: 'jaspreet.t@mo.com', event: 'Device removed', detail: 'OLD-LT-0099', created: 'Oct 30, 2026, 14:22', age: 27 },
])

export const agentAudits = collection<DeviceAudit>('aa', [
  { id: 'aa-1', subject: 'KAVYA-PH', event: 'Agent registered', detail: 'Version 2.4.1', created: 'Nov 20, 2026, 10:40', age: 6 },
  { id: 'aa-2', subject: 'ENG-WS-118', event: 'Agent updated', detail: 'Version 2.4.1', created: 'Nov 25, 2026, 03:00', age: 1 },
  { id: 'aa-3', subject: 'MAYA-MBP', event: 'Agent registered', detail: 'Version 2.4.0', created: 'Nov 14, 2026, 12:29', age: 12 },
  { id: 'aa-4', subject: 'KAVYA-LT-0412', event: 'Heartbeat missed', detail: 'Last seen 3 days ago', created: 'Nov 23, 2026, 08:00', age: 3 },
])

/* --- MDM configuration ------------------------------------------------------------------------------------------------ */

export type MdmOs = 'ios' | 'macos' | 'android' | 'windows' | 'other'
export const MDM_OS: { id: MdmOs; name: string; check: string }[] = [
  { id: 'ios', name: 'iOS', check: 'Header-based' },
  { id: 'macos', name: 'macOS', check: 'Header-based' },
  { id: 'android', name: 'Android', check: 'Certificate-based' },
  { id: 'windows', name: 'Windows', check: 'Certificate-based' },
  { id: 'other', name: 'Other operating systems', check: 'Deny if enabled' },
]

export interface CaCert {
  id: string
  file: string
  /** Certificates in the chain. */
  count: number
  uploaded: string
}

export interface MdmConfig {
  certs: CaCert[]
  /** Placeholder values only. */
  secret: { value: string; created: string } | null
  /** The secret a rotation replaced, valid for 24 hours more. */
  previous: { value: string; until: string } | null
  os: Record<MdmOs, boolean>
}

export const mdmConfig = record<MdmConfig>({
  certs: [{ id: 'ca-1', file: 'mo-root-ca.pem', count: 2, uploaded: 'Nov 10, 2026' }],
  secret: null,
  previous: null,
  os: { ios: false, macos: false, android: false, windows: false, other: false },
})

/* --- Settings (the top bar's gear, live "Settings") ------------------------------------------------------------------- */

export type SettingValue = boolean | number | string

export const NOTIFY_EVENTS = [
  'Account locked',
  'Account unlocked',
  'Password changed via self-service portal',
  'MFA method changed by admin',
  'MFA method changed by user',
  'User profile updated by admin',
  'Password successfully reset via link',
  'Bulk operation success',
  'Bulk operation failure',
] as const

export interface NotifyRow {
  on: boolean
  admin: boolean
  endUser: boolean
  email: boolean
}

export interface SettingsValues {
  values: Record<string, SettingValue>
  notify: Record<string, NotifyRow>
}

export const tenantSettings = record<SettingsValues>({
  values: {
    /* Account > Details: placeholders, never real keys. */
    customerKey: '000000',
    apiKey: 'placeholder-api-key-0000000000000000',
    tokenKey: 'placeholder-token-key-000000000000',
    version: '5.4.2',
    localization: false,
    defaultLanguage: 'en-us',
    dashboardLook: 'classic',
    /* Users */
    autoRegistration: false,
    welcomeEmail: true,
    activationEmail: false,
    activationExpiry: 5,
    inlineRegistration: false,
    otpEmail: false,
    otpPhone: false,
    skipKba: false,
    redirectToApp: false,
    provisionOnRegister: false,
    usernameAlias: false,
    reverify: false,
    allowDeletion: false,
    /* Security > Sign-in and sign-out */
    preventConcurrent: false,
    changeOnFirst: true,
    enforce2fa: true,
    sessionTimeout: false,
    sessionMinutes: 90,
    phoneSignIn: false,
    passkey: false,
    sharedSignIn: false,
    singleLogout: false,
    idpsByGroup: false,
    ntHash: false,
    tacacs: false,
    /* Security > Reset password */
    recoverEmail: true,
    linkRegistered: true,
    otpRegistered: false,
    linkAlternate: false,
    otpAlternate: false,
    recoverPhone: false,
    recover2fa: false,
    /* Security > MFA */
    otpLength: '6',
    otpValidity: 5,
    questionLimit: 3,
    questionsToVerify: 2,
    changeQuestions: true,
    adminMfa: true,
    deviceExpiry: 30,
    issuerName: 'miniOrange',
    /* Security > Security controls */
    noAutoSave: false,
    frameAncestors: '',
    styleSrc: '',
    imgSrc: '',
    scriptSrc: '',
    fontSrc: '',
  },
  notify: Object.fromEntries(
    NOTIFY_EVENTS.map((e, i) => [e, { on: i < 2, admin: true, endUser: i < 2, email: i < 2 }]),
  ) as Record<string, NotifyRow>,
})
