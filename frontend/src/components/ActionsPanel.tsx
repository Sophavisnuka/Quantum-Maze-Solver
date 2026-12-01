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

export default function ActionsPanel({ ready, busy, onCheck, onReset }: Props) {
  const disabled = !ready || busy

  return (
    <div className="actions">
      <button className="btn primary" onClick={onCheck} disabled={disabled}>
        {busy ? <><span className="spinner small" />Running Grover…</> : <><Icon name="check" />Check Path</>}
      </button>
      <button className="btn outline" onClick={onReset} disabled={disabled}>
        <Icon name="undo" />Reset Path
      </button>
    </div>
  )
}
