import { useEffect, useMemo, useRef, useState } from 'react'
import type { Round, Solution } from '../types'
import { buildCircuitSteps } from '../utils/circuitSteps'
import { CircuitView, Histogram } from './Charts'

interface Props {
  solution: Solution
  round: Round
  onClose: () => void
}

const SPEEDS = [0.5, 1, 2, 4]

/** Builds the circuit of one round gate by gate. */
export default function CircuitAnimation({ solution, round, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const steps = useMemo(() => buildCircuitSteps(solution, round), [solution, round])
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(true)
  const [speed, setSpeed] = useState(1)
  const step = steps[index]
  const last = steps.length - 1
  const { top, shots } = round
  const share = step.collected && shots ? step.collected / shots : 0

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal()
  }, [])

  useEffect(() => {
    if (!playing || index >= last) return
    const t = setTimeout(() => setIndex(index + 1), step.hold / speed)
    return () => clearTimeout(t)
  }, [playing, index, last, step, speed])

  const go = (i: number) => {
    setPlaying(false)
    setIndex(Math.max(0, Math.min(last, i)))
  }
  const restart = () => {
    setIndex(0)
    setPlaying(true)
  }
  const togglePlay = () => {
    if (index >= last) restart()
    else setPlaying(!playing)
  }

  return (
    <dialog ref={dialog} className={`anim${share ? ' with-hist' : ''}`} onClose={onClose} aria-labelledby="circuit-title">
      <header>
        <h2 id="circuit-title">Round {round.round}: {step.title}</h2>
        <button onClick={onClose}>Close</button>
      </header>
      <p className="anim-caption">{step.caption}</p>

      <CircuitView
        qubits={solution.qubits}
        iterations={round.iterations}
        lit={step.lit}
        reached={step.reached}
        repeatLabel={`iteration ${step.iteration} of ${round.iterations}`}
        bits={step.bits}
      />

      {share > 0 && top && (
        <div className="anim-hist">
          <h3>Measurement histogram: top {top.length} of {round.distinct_outcomes} distinct outcomes</h3>
          <Histogram
            bars={top.map((b) => ({ ...b, count: Math.round(b.count * share) }))}
            shots={step.collected!}
            scale={top[0].count}
          />
        </div>
      )}

      <div className="anim-meter">
        <span>Chance of measuring a marked route</span>
        <div><i style={{ width: `${step.probability * 100}%` }} /></div>
        <b>{(step.probability * 100).toFixed(1)}%</b>
      </div>

      <div className="anim-controls">
        <button className="primary" onClick={togglePlay}>{playing && index < last ? 'Pause' : 'Play'}</button>
        <button onClick={restart} disabled={index === 0}>Restart</button>
        <button onClick={() => go(index - 1)} disabled={index === 0}>Back</button>
        <button onClick={() => go(index + 1)} disabled={index === last}>Next</button>
        <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))} aria-label="Speed">
          {SPEEDS.map((s) => <option key={s} value={s}>{s}×</option>)}
        </select>
        <div className="anim-slider">
          <input type="range" min={0} max={last} value={index} onChange={(e) => go(Number(e.target.value))} aria-label="Position" />
        </div>
      </div>
      {solution.engine === 'numpy' && (
        <p className="anim-note">
          This maze is large, so the solve ran as a NumPy simulation of the same maths. The diagram shows the equivalent circuit.
        </p>
      )}
    </dialog>
  )
}
