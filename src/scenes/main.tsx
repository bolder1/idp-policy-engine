import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

/* The scenes page (scenes.html): the sign-in preview's frames and films, for
   review. The console's own sheets that the player draws with, in the
   console's order, then the new look's and the page's. */
import '../brand/tokens.css'
import '../brand/kit.css'
import '../brand/picker.css'
import '../brand/screens/testing/player/player.css'
import '../brand/console-theme.css'
import '../brand/rebrand.css'
import '../brand/screens/testing/player/v2/phone-v2.css'
import '../brand/screens/testing/player/v2/hardware-v2.css'
import './scenes.css'

import { ScenesApp } from './ScenesApp'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div className="brand-root">
      <ScenesApp />
    </div>
  </StrictMode>,
)
