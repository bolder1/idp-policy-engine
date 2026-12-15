import { Construction } from 'lucide-react'

import { EmptyState } from '../empty'
import { PageHead } from '../Shell'
import type { AdminPageId } from './pages'
import { AutoAssignPage, GroupFieldsPage, MembershipFieldsPage, ProfileFieldsPage } from './fields-pages'
import { ApprovalsPage, SharedIdentityPage } from './people-pages'
import { CustomScopesPage, InlineHookPage } from './automation-pages'
import { MfaAgentsPage } from './device-pages'
import { GettingStartedPage, ManageCardsPage } from './account-pages'
import { ProgressiveProfilingPage } from './profiling-page'
import { SiemPage } from './siem-page'
import { ReportsPage } from './reports-page'
import { LicensesPage } from './license-page'
import { IdentityProvidersPage } from './idp-page'
import { ProvisioningPage } from './provisioning-page'
import { BrandingPage } from './branding-page'
import { CustomProvidersPage } from './providers-page'
import { TemplatesPage } from './templates-page'
import { RulesPage } from './rules-page'
import { WorkflowsPage } from './workflows-page'
import { TrustedDevicesPage } from './trusted-devices-page'
import { AllDevicesLive, MfaAgentsLive } from './devices-live'
import { shows } from '../rollout'

/* Devices as the live console reads on 14 Dec 2026 (rollout `devicesLive`, Design only). */
const DEVICES_LIVE = shows('devicesLive')
import { MdmPage } from './mdm-page'
import { SettingsPage } from './settings-page'
import './admin.css'

/* The copied admin pages, one screen keyed by page (admin/pages.ts). A page not built yet never gets a rail row that
   opens it, so the fallback is for a stale link only. */
export function AdminPage({ page }: { page: AdminPageId }) {
  switch (page) {
    case 'getting-started':
      return <GettingStartedPage />
    case 'profile-fields':
      return <ProfileFieldsPage />
    case 'shared-identity':
      return <SharedIdentityPage />
    case 'group-fields':
      return <GroupFieldsPage />
    case 'membership-fields':
      return <MembershipFieldsPage />
    case 'auto-assign':
      return <AutoAssignPage />
    case 'custom-scopes':
      return <CustomScopesPage />
    case 'inline-hook':
      return <InlineHookPage />
    case 'approvals':
      return <ApprovalsPage />
    case 'mfa-agents':
      return DEVICES_LIVE ? <MfaAgentsLive /> : <MfaAgentsPage />
    case 'manage-cards':
      return <ManageCardsPage />
    case 'progressive-profiling':
      return <ProgressiveProfilingPage />
    case 'siem':
      return <SiemPage />
    case 'reports':
      return <ReportsPage />
    case 'licenses':
      return <LicensesPage />
    case 'identity-providers':
      return <IdentityProvidersPage />
    case 'provisioning':
      return <ProvisioningPage />
    case 'branding':
      return <BrandingPage />
    case 'custom-providers':
      return <CustomProvidersPage />
    case 'templates':
      return <TemplatesPage />
    case 'rules':
      return <RulesPage />
    case 'workflows':
      return <WorkflowsPage />
    case 'trusted-devices':
      return DEVICES_LIVE ? <AllDevicesLive /> : <TrustedDevicesPage />
    case 'mdm':
      return <MdmPage />
    case 'settings':
      return <SettingsPage />
    default:
      return (
        <div className="bpage badm">
          <PageHead title="Coming soon" />
          <EmptyState icon={Construction} title="This page is not built yet" />
        </div>
      )
  }
}
