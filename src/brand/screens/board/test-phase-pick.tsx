import { Picker } from '../../picker'
import { TEST_PHASE_PICK, useTestPhase } from './test-phase'

/* Test sign-in's Phase dropdown (test-phase.ts), in a file of its own so it exports a component only. */
/** The dropdown in Test sign-in's bar, beside its title. Not drawn with the entry off. */
export function TestPhasePick() {
  const [phase, setPhase] = useTestPhase()
  if (!TEST_PHASE_PICK) return null
  return (
    <span className="bcr-phase">
      <Picker
        label="Phase"
        value={String(phase)}
        options={[
          { value: '1', label: 'Phase 1' },
          { value: '2', label: 'Phase 2' },
        ]}
        onChange={(v) => setPhase(v === '2' ? 2 : 1)}
      />
    </span>
  )
}
