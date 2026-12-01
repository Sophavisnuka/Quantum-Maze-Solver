import type { Solution } from '../types'
import { CircuitView, Histogram, ProbCurve } from './Charts'
import { explainHistogram } from '../utils/histogram'
import { Card } from './ui'

interface Props {
  solution: Solution
  roundIdx: number
  onRoundChange: (i: number) => void
}

export default function CircuitPanel({ solution, roundIdx, onRoundChange }: Props) {
  const rd = solution.rounds[Math.min(roundIdx, solution.rounds.length - 1)]
  if (!rd) return null
  const meaning = explainHistogram(solution, rd)

  const roundPicker = (
    <label className="inline-field">
      Round
      <select value={roundIdx} onChange={(e) => onRoundChange(Number(e.target.value))}>
        {solution.rounds.map((r, i) => (
          <option key={r.round} value={i}>
            {r.round} ({r.marked} marked, {r.iterations} iterations)
          </option>
        ))}
      </select>
    </label>
  )

  return (
    <Card title="Quantum Circuit & Measurements" icon="circuit" actions={roundPicker} className="circuit-card">
      <div className="viz-grid">
        <section className="viz viz-wide">
          <h3>Circuit <span className="muted">({solution.qubits} qubits)</span></h3>
          <p className="hint">
            Hadamards put all {solution.search_space.toLocaleString()} routes in superposition. Each Grover
            iteration flips the sign of the {rd.marked} marked routes (oracle) and reflects every amplitude about
            the mean (diffuser). Measurement then collapses to a route.
          </p>
          <div className="circuit-legend">
            <span><i className="c-key h" />Hadamard</span>
            <span><i className="c-key oracle" />Oracle</span>
            <span><i className="c-key diff" />Diffuser</span>
            <span><i className="c-key meas" />Measurement</span>
          </div>
          <CircuitView qubits={solution.qubits} iterations={rd.iterations} />
        </section>

        {rd.top && rd.shots && (
          <section className="viz">
            <h3>Measurement histogram <span className="muted">({rd.shots} shots)</span></h3>
            <p className="hint">
              Top {rd.top.length} of {rd.distinct_outcomes} distinct outcomes.
              <span className="key marked" /> marked route <span className="key other" /> not marked.
              P(marked) measured <b>{(rd.p_marked * 100).toFixed(1)}%</b>
              {rd.theory_p != null && <> vs theory <b>{(rd.theory_p * 100).toFixed(1)}%</b></>}.
            </p>
            <div className="chart-scroll">
              <Histogram bars={rd.top} shots={rd.shots} />
            </div>
            {meaning && (
              <details className="explain">
                <summary>What do these numbers mean?</summary>
                <div className="explain-body">
                  <p>{meaning.row}</p>
                  <p>{meaning.expected}</p>
                  <p>{meaning.distinct}</p>
                  <p>Rounds differ because each one marks fewer routes. The same shots are split among fewer bitstrings, so each marked bar gets taller.</p>
                </div>
              </details>
            )}
          </section>
        )}

        {rd.curve && (
          <section className="viz">
            <h3>Success probability vs iterations</h3>
            <p className="hint">
              Theory curve sin²((2k+1)θ). Too few or too many iterations lowers the odds; the big dot is the
              count used and the ring is the measured result.
            </p>
            <ProbCurve curve={rd.curve} chosen={rd.iterations} measured={rd.p_marked} />
          </section>
        )}
      </div>
    </Card>
  )
}
