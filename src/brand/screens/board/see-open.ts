/* Sign-in preview starts folded in Test sign-in's result; the admin's open / shut holds for the rest of the session,
   shared by the side panel (CheckBasicResult.tsx) and the board's result (CheckBoardResult.tsx). A module of its own,
   so the component files export components only. */
let seeOpenMemo = false

/** The session's open / shut for Sign-in preview. */
export const seeOpen = (): boolean => seeOpenMemo

/** Sets the session's open / shut for Sign-in preview (the tests draw it open with this). */
export function rememberSeeOpen(open: boolean): boolean {
  seeOpenMemo = open
  return open
}
