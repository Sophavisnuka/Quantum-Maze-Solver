import type { Verdict } from '../types'
import { Icon } from './ui'

interface Props {
  ready: boolean
  busy: boolean
  error: string
  verdict: Verdict | null
  onCheck: () => void
  onReset: () => void
}

// One button: Check Path until the path has been checked, then Reset Path.
export default function ActionsPanel({ ready, busy, verdict, onCheck, onReset }: Props) {
  const disabled = !ready || busy
  const checked = verdict !== null

  return (
    <div className="actions">
      {checked ? (
        <button className="btn outline" onClick={onReset} disabled={disabled}>
          <Icon name="undo" />Reset Path
        </button>
      ) : (
        <button className="btn primary" onClick={onCheck} disabled={disabled}>
          {busy ? <><span className="spinner small" />Running Grover…</> : <><Icon name="check" />Check Path</>}
        </button>
      )}
    </div>
  )
}
