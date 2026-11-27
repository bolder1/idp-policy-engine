import { collection } from './collection'

/* -----------------------------------------------------------------------------
   Round 2 seed data (owner, 26 Nov 2026): Progressive profiling, SIEM, Reports and Manage license, in the showcase
   tenant's people and applications. Report rows are a modelled sample, as Sign-in activity's are.
   -------------------------------------------------------------------------- */

/* --- Progressive profiling ------------------------------------------------------------------------------------------ */

export interface ProfilingQuestion {
  question: string
  /** A user profile field's id (seed.ts `profileFields`). */
  field: string
  position: number
}

export interface ProgressiveProfile {
  id: string
  name: string
  heading: string
  maxPrompt: number
  skippable: boolean
  preference: number
  afterSignUp: boolean
  enabled: boolean
  questions: ProfilingQuestion[]
}

export const progressiveProfiles = collection<ProgressiveProfile>('pp', [
  {
    id: 'pp-1',
    name: 'Complete contact details',
    heading: 'Please complete your profile',
    maxPrompt: 3,
    skippable: true,
    preference: 1,
    afterSignUp: true,
    enabled: true,
    questions: [{ question: 'What is your mobile number?', field: 'pf-phone', position: 1 }],
  },
  {
    id: 'pp-2',
    name: 'Department and cost center',
    heading: 'Tell us where you work',
    maxPrompt: 5,
    skippable: false,
    preference: 2,
    afterSignUp: false,
    enabled: false,
    questions: [
      { question: 'Which department are you in?', field: 'pf-department', position: 1 },
      { question: 'What is your cost center?', field: 'pf-cost-center', position: 2 },
    ],
  },
])

/* --- SIEM management ---------------------------------------------------------------------------------------------------- */

export type SiemTool = 'sumo' | 'splunk' | 'wazuh'
export const SIEM_TOOLS: { value: SiemTool; label: string }[] = [
  { value: 'sumo', label: 'Sumo Logic' },
  { value: 'splunk', label: 'Splunk' },
  { value: 'wazuh', label: 'Wazuh' },
]
export type SiemAuth = 'none' | 'basic' | 'bearer' | 'custom'

export interface SiemConfig {
  id: string
  name: string
  tool: SiemTool
  protocol: 'API' | 'TCP'
  format: 'JSON' | 'SYSLOG'
  apiKey: string
  endpoint: string
  host: string
  port: string
  auth: SiemAuth
  active: boolean
}

export const siemConfigs = collection<SiemConfig>('sm', [
  {
    id: 'sm-1',
    name: 'Security operations',
    tool: 'splunk',
    protocol: 'API',
    format: 'JSON',
    apiKey: 'spl_9c41e2aa',
    endpoint: 'https://splunk.mo.com:8088/services/collector',
    host: '',
    port: '',
    auth: 'bearer',
    active: true,
  },
  {
    id: 'sm-2',
    name: 'Audit archive',
    tool: 'wazuh',
    protocol: 'TCP',
    format: 'SYSLOG',
    apiKey: '',
    endpoint: '',
    host: 'wazuh.mo.com',
    port: '1514',
    auth: 'none',
    active: false,
  },
])

/* --- Reports ------------------------------------------------------------------------------------------------------------ */

export type ReportKind = 'user-data' | 'auth' | 'audit' | 'sso' | 'generic'

export interface ReportCard {
  id: string
  title: string
  caption: string
  kind: ReportKind
  isNew?: boolean
}

/** The live Reports page's nineteen cards, in its order (read 26 Nov 2026). Captions 12 to 19 were not read; theirs
 *  are written from the report's name. */
export const REPORTS: ReportCard[] = [
  { id: 'user-data', title: 'User data report', kind: 'user-data', isNew: true, caption: 'Detailed insights into user data like registration, inactive users, app access and group memberships.' },
  { id: 'mfa', title: 'MFA report', kind: 'generic', isNew: true, caption: 'Detailed breakdown of all the MFA methods used by end users.' },
  { id: 'active-usage', title: 'Active usage report', kind: 'generic', caption: 'See when users sign in and what actions they take.' },
  { id: 'sso-usage', title: 'SSO usage report', kind: 'sso', caption: 'Who is reaching which app through SSO, with sign-in and sign-out times.' },
  { id: 'user-login', title: 'User login report', kind: 'auth', caption: 'User authentication in detail, with the MFA methods each user signs in with.' },
  { id: 'detailed-auth', title: 'Detailed authentication report', kind: 'auth', caption: 'Each sign-in with its IP address, request time, authentication time and more.' },
  { id: 'radius', title: 'Radius authentication report', kind: 'generic', caption: 'Radius requests and responses for sign-ins through Radius 2FA and VPN MFA.' },
  { id: 'tacacs-auth', title: 'Tacacs authentication report', kind: 'generic', caption: 'Authentications through Tacacs devices.' },
  { id: 'tacacs-authz', title: 'Tacacs authorization report', kind: 'generic', caption: 'Authorization commands run on Tacacs devices.' },
  { id: 'tacacs-acct', title: 'Tacacs accounting report', kind: 'generic', caption: 'Accounting commands run on Tacacs devices.' },
  { id: 'provisioning', title: 'Provisioning report', kind: 'generic', caption: 'Users and groups provisioned, imported or deleted, by connector.' },
  { id: 'adaptive', title: 'Adaptive authentication report', kind: 'generic', caption: 'Sign-ins checked by adaptive restrictions, and what each decided.' },
  { id: 'devices', title: 'User devices report', kind: 'generic', caption: 'The devices each user signs in from.' },
  { id: 'registration', title: 'User registration report', kind: 'generic', caption: 'New users and when they registered.' },
  { id: 'admin-audit', title: 'Admin activity audit report', kind: 'audit', caption: 'Every change an admin made, with who, what and when.' },
  { id: 'bulk', title: 'Bulk operation report', kind: 'generic', caption: 'Bulk imports, updates and deletes, with their results.' },
  { id: 'sms', title: 'SMS report', kind: 'generic', caption: 'SMS messages sent, by day and by purpose.' },
  { id: 'scheduler', title: 'Scheduler history', kind: 'generic', caption: 'Scheduled jobs and how each run ended.' },
  { id: 'email-audit', title: 'Email audit report', kind: 'generic', caption: 'Emails sent to users, with their delivery status.' },
]

/** A sign-in, the rows the authentication and usage reports read. */
export interface ReportSignIn {
  id: string
  email: string
  app: string
  method: string
  ip: string
  time: string
  ok: boolean
}

export const REPORT_SIGN_INS: ReportSignIn[] = [
  { id: 'r1', email: 'kavya.m@mo.com', app: 'HRMS', method: 'Password', ip: '10.20.4.18', time: 'Nov 26, 2026, 09:02:11', ok: true },
  { id: 'r2', email: 'kavya.m@mo.com', app: 'HRMS', method: 'miniOrange push', ip: '10.20.4.18', time: 'Nov 26, 2026, 09:02:40', ok: true },
  { id: 'r3', email: 'rahul.v@mo.com', app: 'Dropbox', method: 'OTP over SMS', ip: '49.36.112.7', time: 'Nov 26, 2026, 08:47:03', ok: false },
  { id: 'r4', email: 'maya.i@mo.com', app: 'Microsoft Outlook', method: 'Google Authenticator', ip: '10.20.9.66', time: 'Nov 26, 2026, 08:31:25', ok: true },
  { id: 'r5', email: 'leo.f@ext.com', app: 'Dropbox', method: 'OTP over email', ip: '103.21.244.9', time: 'Nov 25, 2026, 19:12:58', ok: true },
  { id: 'r6', email: 'emily.c@mo.com', app: 'HRMS', method: 'Password', ip: '10.20.4.52', time: 'Nov 25, 2026, 17:40:14', ok: true },
  { id: 'r7', email: 'aisha.k@mo.com', app: 'Microsoft Outlook', method: 'FIDO2 (biometric)', ip: '10.20.7.3', time: 'Nov 25, 2026, 16:05:31', ok: true },
  { id: 'r8', email: 'james.w@mo.com', app: 'Dropbox', method: 'OTP over SMS', ip: '82.14.9.201', time: 'Nov 25, 2026, 11:22:47', ok: false },
  { id: 'r9', email: 'neha.k@mo.com', app: 'HRMS', method: 'Email link', ip: '10.20.4.19', time: 'Nov 24, 2026, 10:15:09', ok: true },
]

/** The live Authentication type list (Detailed authentication report), in sentence case. */
export const AUTH_TYPES = [
  'OTP over SMS',
  'OTP over email',
  'OTP over SMS and email',
  'Email link',
  'SMS link',
  'miniOrange OTP',
  'Hardware token',
  'miniOrange QR verify',
  'miniOrange push',
  'Google Authenticator',
  'Microsoft Authenticator',
  'Authy Authenticator',
  'FIDO2 (biometric)',
  'Password',
  'OTP over phone call',
  'Display token',
  'Static code',
  'Microsoft push',
  'Magic link',
  'OTP over WhatsApp',
]

export interface AuditEvent {
  id: string
  actor: string
  ip: string
  target: string
  event: string
  message: string
  ok: boolean
  created: string
}

export const AUDIT_EVENTS: AuditEvent[] = [
  { id: 'a1', actor: 'kavya.m@mo.com', ip: '10.20.4.18', target: 'HRMS', event: 'Update app', message: 'Changed the sign-in policy on HRMS', ok: true, created: 'Nov 26, 2026, 09:10:02' },
  { id: 'a2', actor: 'kavya.m@mo.com', ip: '10.20.4.18', target: 'rahul.v@mo.com', event: "Update user's phone", message: "Updated the user's phone number", ok: true, created: 'Nov 25, 2026, 18:44:19' },
  { id: 'a3', actor: 'aisha.k@mo.com', ip: '10.20.7.3', target: 'Okta', event: 'Create OAuth IdP', message: 'Added an OAuth identity provider', ok: true, created: 'Nov 25, 2026, 14:02:50' },
  { id: 'a4', actor: 'aisha.k@mo.com', ip: '10.20.7.3', target: 'Google Authenticator', event: 'Add MFA method', message: 'Turned on an MFA method for end users', ok: true, created: 'Nov 24, 2026, 12:31:07' },
  { id: 'a5', actor: 'kavya.m@mo.com', ip: '49.36.112.7', target: 'james.w@mo.com', event: 'Add user profile', message: 'The email address is already in use', ok: false, created: 'Nov 24, 2026, 09:58:43' },
]

/** User data report's pre-configured reports (the live list, read 26 Nov 2026). */
export const USER_DATA_REPORTS: { id: string; title: string; caption: string; columns: string[] }[] = [
  { id: 'mfa-registration', title: 'User MFA registration report', caption: 'MFA registration details of users, with enrolled methods and enrollment time.', columns: ['Primary email', 'Username', 'Active MFA method', 'Enrolled MFA methods'] },
  { id: 'groups-apps', title: 'Users groups and app access report', caption: 'A breakdown of the apps and groups each user can reach.', columns: ['Primary email', 'Groups', 'Apps'] },
  { id: 'disabled', title: 'Disabled users report', caption: 'Users whose accounts are disabled.', columns: ['Primary email', 'Username', 'Disabled on'] },
  { id: 'apps-access', title: 'Users apps access report', caption: 'The apps each user has access to.', columns: ['Primary email', 'Apps'] },
  { id: 'dormant', title: 'Dormant users report', caption: 'Users who have not signed in for a while.', columns: ['Primary email', 'Username', 'Last sign-in'] },
  { id: 'registration', title: 'User registration report', caption: 'Newly registered users, with creation time, 2FA method and last sign-in.', columns: ['Primary email', 'Created', '2FA method', 'Last sign-in'] },
]

export interface PersonalReport {
  id: string
  name: string
  base: string
}

export const personalReports = collection<PersonalReport>('prr', [])

/* --- Manage license ------------------------------------------------------------------------------------------------------ */

export const LICENSE = {
  type: 'Premium',
  purchased: 'Jan 12, 2026, 10:30:00 AM',
  expires: 'Jan 12, 2027, 10:30:00 AM',
  instances: 'N/A',
  subsites: 'N/A',
  spIdp: 'N/A',
  users: '500',
  sms: '2,000',
  email: '10,000',
}

export interface Payment {
  id: string
  plan: string
  description: string
  amount: string
  date: string
  status: 'Success' | 'Failed' | 'Pending'
}

export const PAYMENTS: Payment[] = [
  { id: 'p1', plan: 'Premium', description: 'Annual licence, 500 users', amount: 'USD 4,500.00', date: 'Jan 12, 2026, 10:30:00 AM', status: 'Success' },
  { id: 'p2', plan: 'SMS top up', description: '2,000 SMS credits', amount: 'USD 120.00', date: 'Jun 3, 2026, 03:12:44 PM', status: 'Success' },
  { id: 'p3', plan: 'Email top up', description: '10,000 email credits', amount: 'USD 40.00', date: 'Sep 18, 2026, 11:05:09 AM', status: 'Failed' },
]

export const RELEASES: { id: string; license: string; expires: string }[] = [
  { id: 'rl1', license: 'miniOrange IdP on-premise 4.2', expires: 'Jan 12, 2027' },
  { id: 'rl2', license: 'miniOrange MFA agent 4.2.1', expires: 'Jan 12, 2027' },
]
