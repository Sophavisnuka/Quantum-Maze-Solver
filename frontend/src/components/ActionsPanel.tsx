import type { Verdict } from '../types'
import { Icon } from './ui'

interface Props {
  ready: boolean
  busy: boolean
  canUndo: boolean
  canReset: boolean
  solved: boolean
  error: string
  verdict: Verdict | null
  onCheck: () => void
  onSolve: () => void
  onUndo: () => void
  onReset: () => void
  onShowResult: () => void
}

export default function ActionsPanel({ ready, busy, canUndo, canReset, solved, error, verdict, onCheck, onSolve, onUndo, onReset, onShowResult }: Props) {
  const disabled = !ready || busy

  return (
    <>
      <div className="actions">
        <button className="btn primary" onClick={onCheck} disabled={disabled}>
          {busy ? <><span className="spinner small" />Running Grover…</> : <><Icon name="check" />Check path</>}
        </button>
        <button className="btn outline" onClick={onSolve} disabled={disabled}>
          <Icon name="atom" />Solve with Grover
        </button>
        <button className="btn ghost" onClick={onUndo} disabled={disabled || !canUndo} title="Undo the last move or jump (Z)">
          <Icon name="undo" />Undo <kbd>Z</kbd>
        </button>
        <button className="btn ghost" onClick={onReset} disabled={disabled || !canReset} title="Start again from the start">
          <Icon name="refresh" />Reset path
        </button>
      </div>
      {(error || verdict) && (
        <div className={`status ${error ? 'bad' : verdict?.perfect ? 'win' : verdict?.ok ? 'ok' : 'warn'}`} role="status">
          {verdict?.perfect && <span className="win-title">You matched Grover!</span>}
          <span>{error || verdict?.text}</span>
          {!error && solved && (
            <button className="link" onClick={onShowResult}>See how Grover found it →</button>
          )}
        </div>
      )}
    </>
  )
}
