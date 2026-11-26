import { collection } from './collection'

/* -----------------------------------------------------------------------------
   Round 3 seed data: Identity providers and Provisioning (live console read 26 Nov 2026,
   docs/research/admin-pages-26-nov/A-setup-and-devices.md sections 2 and 3). The tenant's own rows are not copied:
   the list carries the built-in miniOrange row and Google as the live page did, plus two showcase rows so the SAML
   and AD/LDAP forms open filled in.
   -------------------------------------------------------------------------- */

/* --- Identity providers ------------------------------------------------------------------------------------------ */

/** Which form a type opens. SAML, OAuth/OpenID and AD/LDAP were read live; `generic` is inferred. */
export type IdpForm = 'saml' | 'oauth' | 'ldap' | 'generic'

/** The type caption under a catalogue card and in the list's Type column (the live captions). */
export type IdpKind = 'SAML' | 'OAuth' | 'LDAP' | 'API' | 'Database' | 'CAS' | 'JWT' | 'OpenID' | 'RADIUS' | 'Web 3.0' | 'miniOrange'

export interface IdpCatalogueEntry {
  id: string
  name: string
  kind: IdpKind
  form: IdpForm
  /** AppLogo id where the logo registry has the brand's mark. */
  logo?: string
  featured?: boolean
  /** A social connection (Add social connection, the list's Social connections filter). */
  social?: boolean
  /** A generic provider the admin configures by hand (Show custom IdPs only). Inferred: the live page did not say. */
  custom?: boolean
}

/** The live catalogue's 34 cards, alphabetical as the live page lists them. */
export const IDP_CATALOGUE: readonly IdpCatalogueEntry[] = [
  { id: 'adfs', name: 'ADFS', kind: 'SAML', form: 'saml' },
  { id: 'ad-ldap', name: 'AD/LDAP', kind: 'LDAP', form: 'ldap', custom: true },
  { id: 'apple', name: 'Apple', kind: 'OAuth', form: 'oauth', social: true },
  { id: 'aws-cognito', name: 'AWS Cognito', kind: 'API', form: 'generic', logo: 'aws' },
  { id: 'bigcommerce', name: 'BigCommerce', kind: 'API', form: 'generic', featured: true },
  { id: 'cas', name: 'CAS Server', kind: 'CAS', form: 'generic', custom: true },
  { id: 'custom-api', name: 'Custom sign-in API', kind: 'API', form: 'generic', custom: true },
  { id: 'entra', name: 'Entra ID', kind: 'SAML', form: 'saml', logo: 'm365', featured: true },
  { id: 'facebook', name: 'Facebook', kind: 'OAuth', form: 'oauth', social: true },
  { id: 'google', name: 'Google', kind: 'OAuth', form: 'oauth', logo: 'google', featured: true, social: true },
  { id: 'google-workspace', name: 'Google Workspace', kind: 'SAML', form: 'saml', logo: 'google' },
  { id: 'jwt', name: 'JWT', kind: 'JWT', form: 'generic', custom: true },
  { id: 'linkedin', name: 'LinkedIn', kind: 'OAuth', form: 'oauth', social: true },
  { id: 'magento-1', name: 'Magento 1.0+', kind: 'API', form: 'generic' },
  { id: 'magento-2', name: 'Magento 2.0+', kind: 'API', form: 'generic' },
  { id: 'mariadb', name: 'MariaDB', kind: 'Database', form: 'generic' },
  { id: 'microsoft', name: 'Microsoft', kind: 'OAuth', form: 'oauth', logo: 'm365', social: true },
  { id: 'microsoft-ad', name: 'Microsoft AD', kind: 'LDAP', form: 'ldap', logo: 'm365', featured: true },
  { id: 'mssql', name: 'MicrosoftSQL', kind: 'Database', form: 'generic' },
  { id: 'moodle', name: 'Moodle', kind: 'API', form: 'generic' },
  { id: 'mysql', name: 'MySQL', kind: 'Database', form: 'generic' },
  { id: 'oauth', name: 'OAuth Provider', kind: 'OAuth', form: 'oauth', featured: true, custom: true },
  { id: 'okta', name: 'Okta', kind: 'SAML', form: 'saml', logo: 'okta' },
  { id: 'openid', name: 'OpenID', kind: 'OpenID', form: 'oauth', custom: true },
  { id: 'openldap', name: 'OpenLDAP', kind: 'LDAP', form: 'ldap' },
  { id: 'oracledb', name: 'OracleDB', kind: 'Database', form: 'generic', featured: true },
  { id: 'ping', name: 'Ping Identity', kind: 'SAML', form: 'saml' },
  { id: 'postgresql', name: 'PostgreSQL', kind: 'Database', form: 'generic' },
  { id: 'radius', name: 'Radius', kind: 'RADIUS', form: 'generic', custom: true },
  { id: 'saml', name: 'SAML Provider', kind: 'SAML', form: 'saml', custom: true },
  { id: 'vimeo-ott', name: 'Vimeo OTT', kind: 'API', form: 'generic' },
  { id: 'web3', name: 'Web 3.0', kind: 'Web 3.0', form: 'generic' },
  { id: 'wordpress', name: 'Wordpress', kind: 'API', form: 'generic' },
]

export const catalogueEntry = (id: string): IdpCatalogueEntry | undefined => IDP_CATALOGUE.find((c) => c.id === id)

export interface SamlConfig {
  idpName: string
  entityId: string
  ssoUrl: string
  sloUrl: string
  certificates: string[]
  domains: string
  binding: 'HTTP-POST' | 'HTTP-Redirect'
  nameIdFormat: string
  overrideReturnUrl: boolean
  signRequest: boolean
}

export interface OAuthConfig {
  clientId: string
  clientSecret: string
  authorizeUrl: string
  tokenUrl: string
  userInfoUrl: string
  scopes: string
  grant: 'code' | 'password'
  domains: string
  credentialsInHeader: boolean
}

export interface LdapAttribute {
  id: string
  from: string
  to: string
}

export interface LdapConfig {
  store: 'cloud' | 'on-premise'
  identifier: string
  directory: string
  scheme: 'ldap://' | 'ldaps://'
  server: string
  bindDn: string
  bindPassword: string
  searchBases: string
  searchFilter: string
  groupSearchBase: string
  groupSearchFilter: string
  domains: string
  activate: boolean
  fallback: boolean
  adminSignIn: boolean
  syncUsers: boolean
  ssoAttributes: LdapAttribute[]
  provisioningAttributes: LdapAttribute[]
  provision: Record<'createUsers' | 'editUsers' | 'deleteUsers' | 'passwordSync' | 'enableSync' | 'createGroups' | 'editGroups' | 'deleteGroups' | 'memberSync', boolean>
}

export interface GenericConfig {
  domains: string
}

export interface IdentityProvider {
  id: string
  /** The display name the list shows. */
  name: string
  /** The catalogue card it was added from; 'miniorange' for the built-in row. */
  source: string
  kind: IdpKind
  builtIn?: boolean
  isDefault: boolean
  /** Show on sign-in: the live list's switch. */
  showOnSignIn: boolean
  /** The three ticks every form carries in some form (Sign-in options). */
  endUserSignIn: boolean
  promptRegistration: boolean
  /** What the ⋯ Attribute mapping edits: the IdP's attribute and the miniOrange attribute it fills (inferred). */
  mapping: LdapAttribute[]
  saml?: SamlConfig
  oauth?: OAuthConfig
  ldap?: LdapConfig
  generic?: GenericConfig
}

export const NAME_ID_FORMATS = [
  'urn:oasis:names:tc:SAML:1.1:nameid-format:unspecified',
  'urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress',
  'urn:oasis:names:tc:SAML:2.0:nameid-format:persistent',
  'urn:oasis:names:tc:SAML:2.0:nameid-format:transient',
]

export const DIRECTORY_TYPES = ['Active Directory', 'AD LDS', 'OpenLDAP', 'OpenDS', 'Microsoft AD']
export const SEARCH_FILTERS = [
  'Basic User Filter',
  'Enabled User Filter',
  'User in Single Group Custom Filter',
  'User in Multiple Groups Custom Filter',
  'Write your Custom Filter',
]

export const blankSaml = (): SamlConfig => ({
  idpName: '',
  entityId: '',
  ssoUrl: '',
  sloUrl: '',
  certificates: [''],
  domains: '',
  binding: 'HTTP-Redirect',
  nameIdFormat: NAME_ID_FORMATS[0],
  overrideReturnUrl: false,
  signRequest: false,
})

/* The public endpoints of the social providers, so their form opens filled in (inferred: the live social forms were
   not opened). */
const SOCIAL_ENDPOINTS: Record<string, Pick<OAuthConfig, 'authorizeUrl' | 'tokenUrl' | 'userInfoUrl' | 'scopes'>> = {
  google: {
    authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    userInfoUrl: 'https://openidconnect.googleapis.com/v1/userinfo',
    scopes: 'openid email profile',
  },
  microsoft: {
    authorizeUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
    tokenUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/token',
    userInfoUrl: 'https://graph.microsoft.com/oidc/userinfo',
    scopes: 'openid email profile',
  },
  facebook: {
    authorizeUrl: 'https://www.facebook.com/v18.0/dialog/oauth',
    tokenUrl: 'https://graph.facebook.com/v18.0/oauth/access_token',
    userInfoUrl: 'https://graph.facebook.com/me',
    scopes: 'email public_profile',
  },
  linkedin: {
    authorizeUrl: 'https://www.linkedin.com/oauth/v2/authorization',
    tokenUrl: 'https://www.linkedin.com/oauth/v2/accessToken',
    userInfoUrl: 'https://api.linkedin.com/v2/userinfo',
    scopes: 'openid email profile',
  },
  apple: {
    authorizeUrl: 'https://appleid.apple.com/auth/authorize',
    tokenUrl: 'https://appleid.apple.com/auth/token',
    userInfoUrl: '',
    scopes: 'name email',
  },
}

export const blankOAuth = (source: string): OAuthConfig => {
  const known = SOCIAL_ENDPOINTS[source] as (typeof SOCIAL_ENDPOINTS)[string] | undefined
  return {
    clientId: '',
    clientSecret: '',
    authorizeUrl: known?.authorizeUrl ?? '',
    tokenUrl: known?.tokenUrl ?? '',
    userInfoUrl: known?.userInfoUrl ?? '',
    scopes: known?.scopes ?? '',
    grant: 'code',
    domains: '',
    credentialsInHeader: false,
  }
}

const NO_PROVISION: LdapConfig['provision'] = {
  createUsers: false,
  editUsers: false,
  deleteUsers: false,
  passwordSync: false,
  enableSync: false,
  createGroups: false,
  editGroups: false,
  deleteGroups: false,
  memberSync: false,
}

export const blankLdap = (source: string): LdapConfig => ({
  store: 'cloud',
  identifier: '',
  directory: source === 'microsoft-ad' ? 'Microsoft AD' : source === 'openldap' ? 'OpenLDAP' : '',
  scheme: 'ldap://',
  server: '',
  bindDn: '',
  bindPassword: '',
  searchBases: '',
  searchFilter: SEARCH_FILTERS[0],
  groupSearchBase: '',
  groupSearchFilter: '',
  domains: '',
  activate: false,
  fallback: false,
  adminSignIn: false,
  syncUsers: false,
  ssoAttributes: [{ id: 'a1', from: 'userPrincipalName', to: 'email' }],
  provisioningAttributes: [],
  provision: { ...NO_PROVISION },
})

export const identityProviders = collection<IdentityProvider>('idp', [
  {
    id: 'idp-1',
    name: 'miniOrange',
    source: 'miniorange',
    kind: 'miniOrange',
    builtIn: true,
    isDefault: true,
    showOnSignIn: true,
    endUserSignIn: true,
    promptRegistration: false,
    mapping: [],
  },
  {
    id: 'idp-2',
    name: 'Google',
    source: 'google',
    kind: 'OAuth',
    isDefault: false,
    showOnSignIn: false,
    endUserSignIn: false,
    promptRegistration: false,
    mapping: [{ id: 'm1', from: 'email', to: 'Email' }],
    oauth: { ...blankOAuth('google'), clientId: '81731-showcase.apps.googleusercontent.com', clientSecret: 'GOCSPX-showcase' },
  },
  {
    id: 'idp-3',
    name: 'Okta workforce',
    source: 'okta',
    kind: 'SAML',
    isDefault: false,
    showOnSignIn: true,
    endUserSignIn: true,
    promptRegistration: false,
    mapping: [
      { id: 'm1', from: 'NameID', to: 'Email' },
      { id: 'm2', from: 'firstName', to: 'First name' },
    ],
    saml: {
      ...blankSaml(),
      idpName: 'okta_workforce',
      entityId: 'http://www.okta.com/exk-showcase',
      ssoUrl: 'https://showcase.okta.com/app/sso/saml',
      certificates: ['-----BEGIN CERTIFICATE-----\nMIIDqDCCApCgAwIBAgIGAY…\n-----END CERTIFICATE-----'],
      domains: 'mo.com',
      binding: 'HTTP-POST',
    },
  },
  {
    id: 'idp-4',
    name: 'Head office AD',
    source: 'ad-ldap',
    kind: 'LDAP',
    isDefault: false,
    showOnSignIn: false,
    endUserSignIn: true,
    promptRegistration: false,
    mapping: [],
    ldap: {
      ...blankLdap('ad-ldap'),
      identifier: 'head_office_ad',
      directory: 'Active Directory',
      scheme: 'ldaps://',
      server: 'dc01.mo.local:636',
      bindDn: 'CN=svc-miniorange,OU=Service,DC=mo,DC=local',
      bindPassword: 'showcase',
      searchBases: 'OU=Staff,DC=mo,DC=local',
      domains: 'mo.com',
      activate: true,
      fallback: true,
    },
  },
])

/* --- Provisioning ------------------------------------------------------------------------------------------------ */

export interface CredentialField {
  key: string
  label: string
  type?: 'text' | 'password'
  placeholder?: string
}

export interface ProvisionApp {
  value: string
  label: string
  /** Step 1's admin credentials. Inferred: the live steps after the pick were not opened. */
  credentials: CredentialField[]
  /** Offered on Import users and Import groups (the live selects). */
  importUsers?: boolean
  importGroups?: boolean
}

const BASE_AND_KEY: CredentialField[] = [
  { key: 'url', label: 'Base URL', placeholder: 'https://' },
  { key: 'token', label: 'API key', type: 'password' },
]

/** The live Select application list, in its order. */
export const PROVISION_APPS: readonly ProvisionApp[] = [
  {
    value: 'active-directory',
    label: 'Active Directory',
    importUsers: true,
    importGroups: true,
    credentials: [
      { key: 'url', label: 'LDAP server URL', placeholder: 'ldaps://dc01.example.local:636' },
      { key: 'dn', label: 'Bind account DN' },
      { key: 'password', label: 'Bind account password', type: 'password' },
    ],
  },
  { value: 'bigcommerce', label: 'BigCommerce', importUsers: true, credentials: [{ key: 'store', label: 'Store hash' }, { key: 'token', label: 'Access token', type: 'password' }] },
  { value: 'custom-app', label: 'Custom App', credentials: BASE_AND_KEY },
  {
    value: 'database',
    label: 'Database',
    importUsers: true,
    credentials: [
      { key: 'url', label: 'Connection URL', placeholder: 'jdbc:mysql://host:3306/users' },
      { key: 'user', label: 'Username' },
      { key: 'password', label: 'Password', type: 'password' },
    ],
  },
  {
    value: 'google-apps',
    label: 'Google Apps',
    importUsers: true,
    importGroups: true,
    credentials: [
      { key: 'domain', label: 'Domain', placeholder: 'example.com' },
      { key: 'admin', label: 'Admin email' },
    ],
  },
  {
    value: 'office-365',
    label: 'Office 365 / Azure AD',
    importUsers: true,
    credentials: [
      { key: 'tenant', label: 'Tenant ID' },
      { key: 'client', label: 'Client ID' },
      { key: 'secret', label: 'Client secret', type: 'password' },
    ],
  },
  {
    value: 'salesforce',
    label: 'Salesforce',
    credentials: [
      { key: 'url', label: 'Instance URL', placeholder: 'https://example.my.salesforce.com' },
      { key: 'client', label: 'Client ID' },
      { key: 'secret', label: 'Client secret', type: 'password' },
    ],
  },
  { value: 'sitefinity', label: 'Sitefinity', credentials: BASE_AND_KEY },
  { value: 'vimeo', label: 'Vimeo', credentials: [{ key: 'token', label: 'API token', type: 'password' }] },
  { value: 'wordpress', label: 'WordPress', credentials: [{ key: 'url', label: 'Site URL', placeholder: 'https://' }, { key: 'token', label: 'Application password', type: 'password' }] },
]

export const provisionAppLabel = (v: string) => PROVISION_APPS.find((a) => a.value === v)?.label ?? v

export type ProvisionDirection = 'push' | 'pull' | 'both'

export interface ProvisionMapping {
  id: string
  /** The miniOrange user attribute. */
  from: string
  /** The application's attribute. */
  to: string
}

export interface ProvisionConnection {
  id: string
  app: string
  credentials: Record<string, string>
  direction: ProvisionDirection
  create: boolean
  update: boolean
  deactivate: boolean
  mappings: ProvisionMapping[]
  active: boolean
}

export const MO_ATTRIBUTES = ['Username', 'Email', 'First name', 'Last name', 'Phone', 'Groups', 'Department']

export const provisionConnections = collection<ProvisionConnection>('prov', [
  {
    id: 'prov-1',
    app: 'office-365',
    credentials: { tenant: '3f2c-showcase', client: 'a91e-showcase', secret: 'showcase' },
    direction: 'push',
    create: true,
    update: true,
    deactivate: true,
    mappings: [
      { id: 'p1', from: 'Email', to: 'userPrincipalName' },
      { id: 'p2', from: 'First name', to: 'givenName' },
      { id: 'p3', from: 'Last name', to: 'surname' },
    ],
    active: true,
  },
  {
    id: 'prov-2',
    app: 'google-apps',
    credentials: { domain: 'mo.com', admin: 'kavya.m@mo.com' },
    direction: 'both',
    create: true,
    update: true,
    deactivate: false,
    mappings: [
      { id: 'p1', from: 'Email', to: 'primaryEmail' },
      { id: 'p2', from: 'First name', to: 'name.givenName' },
    ],
    active: false,
  },
])

export interface ImportRun {
  id: string
  app: string
  what: 'users' | 'groups'
  by: string
  at: string
  status: 'Completed' | 'In progress'
}

export const importRuns = collection<ImportRun>('imp', [
  { id: 'imp-1', app: 'active-directory', what: 'users', by: 'kavya.m@mo.com', at: 'Nov 24, 2026, 10:12', status: 'Completed' },
  { id: 'imp-2', app: 'active-directory', what: 'groups', by: 'kavya.m@mo.com', at: 'Nov 24, 2026, 10:15', status: 'Completed' },
  { id: 'imp-3', app: 'google-apps', what: 'users', by: 'kavya.m@mo.com', at: 'Nov 25, 2026, 16:40', status: 'Completed' },
])
