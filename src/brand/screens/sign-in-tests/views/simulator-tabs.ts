import { shows } from '../../../rollout'
import { SIMULATOR } from '../names'

/** The Simulator's sections as page tabs under the title (owner, 7 Dec 2026: "make this part of the simulator, not an
 *  option"). Design only (rollout `simulatorTabs`); off it, the bar keeps its View switch (ViewSwitch.tsx), unchanged. */
export const SIMULATOR_TABS: boolean = shows('simulatorTabs')

/** The tablist's name: distinct from the tables path's Tabs (named for the page), so their selection springs never meet. */
export const SIMULATOR_TABS_NAME = `${SIMULATOR} sections`
