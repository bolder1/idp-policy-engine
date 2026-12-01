import type { BrandScreen } from '../store'

/* The Console switch (Shell.tsx) flips the console with the page left mounted. On these pages the flip changes what the
   page's one draft covers: a sign-in page's registration, sender and heading choices, the tenant's default sender, the
   dashboard's look. So a flip there asks first, as leaving does, and the page starts its draft again from what is
   saved. Authentication methods asks for a reason of its own (Shell.tsx). Design only: the switch is. */

/** True when a flip on `screen` changes what its draft covers. */
export function flipChangesDraft(screen: BrandScreen): boolean {
  return (screen.name === 'admin' && (screen.page === 'branding' || screen.page === 'custom-providers')) || screen.name === 'org-dashboard'
}
