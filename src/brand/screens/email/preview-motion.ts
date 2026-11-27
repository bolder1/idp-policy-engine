/* Show / hide the preview (owner, 27 Nov 2026: "an option to show and hide the preview, and a sliding, smooth animation").
   The popup narrows to the form alone (its width eases in email.css) while the preview slides out to the right; reduced
   motion fades it instead. Shared by the email and deny screen editors. Its own file so the editors keep fast refresh. */

export const PREVIEWLESS_W = 520

export const previewSlide = (reduce: boolean | null) =>
  reduce
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.15 } }
    : {
        initial: { opacity: 0, x: 48 },
        animate: { opacity: 1, x: 0 },
        exit: { opacity: 0, x: 48 },
        transition: { type: 'spring' as const, stiffness: 320, damping: 34 },
      }
