/* The Proposed Settings page's six sections (ConsoleSettingsPage.tsx). A module of its own so the route type in
   store.tsx names them without loading the page. */

export type ConsoleSettingsSection = 'general' | 'sessions' | 'lifecycle' | 'notifications' | 'developer' | 'billing'

export const CONSOLE_SETTINGS_SECTIONS: { id: ConsoleSettingsSection; label: string }[] = [
  { id: 'general', label: 'General' },
  { id: 'sessions', label: 'Sign-in and sessions' },
  { id: 'lifecycle', label: 'User lifecycle' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'developer', label: 'Developer' },
  { id: 'billing', label: 'Billing' },
]
