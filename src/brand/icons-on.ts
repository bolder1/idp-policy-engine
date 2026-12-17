import { shows } from './rollout'
import './icons-on.css'

/* Icons on inner pages are always shown, never only on hover (owner, 17 Dec 2026: "those should be visible by
   default … in a list or a table those are okay, but for the inner pages … this icon should be visible by default,
   always"). Rollout `iconsAlwaysOn`, Design only.

   Stylesheets load for every line, so the rules that undo each hover reveal are scoped to `html[data-icons-on]`, set
   here once at start. The hover-only rules themselves stay as they were for the other lines. */
if (shows('iconsAlwaysOn') && typeof document !== 'undefined') document.documentElement.dataset.iconsOn = ''
