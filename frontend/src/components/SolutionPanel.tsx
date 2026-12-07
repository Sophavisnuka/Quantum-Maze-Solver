import { useMemo, useState } from 'react'
import type { MazeData, Solution } from '../types'
import { fmtTime } from '../utils/format'
import GroverAnimation from './GroverAnimation'
import { Card, Icon, Metric } from './ui'

interface Props {
  solution: Solution
  maze: MazeData
  selectedBits: string
  onSelectRoute: (bits: string) => void
}

export default function SolutionPanel({ solution, maze, selectedBits, onSelectRoute }: Props) {
  const [watching, setWatching] = useState(false)
  const routes = useMemo(
    () => [...(solution.routes ?? [])].sort((x, y) => x.length - y.length || x.bits.localeCompare(y.bits)),
    [solution],
  )

  const watch = solution.routes && (
    <button className="btn primary small" onClick={() => setWatching(true)}>
      <Icon name="play" size={14} />Watch how Grover found it
    </button>
  )

  return (
    <Card title="Grover Search Results" icon="atom" actions={watch}>
      {watching && solution.routes && (
        <GroverAnimation solution={solution} routes={solution.routes} maze={maze} onClose={() => setWatching(false)} />
      )}

      <div className="metrics kpis">
        <Metric icon="cpu" value={solution.qubits} label="Qubits" />
        <Metric icon="layers" value={solution.search_space.toLocaleString()} label="Candidate routes (2ⁿ)" />
        <Metric icon="route" value={solution.valid_routes.toLocaleString()} label="Valid routes to the exit" />
        <Metric icon="ruler" value={solution.length} label="Steps in shortest route" tone="grover" />
        <Metric
          icon="clock"
          value={solution.elapsed_ms != null ? fmtTime(solution.elapsed_ms) : '–'}
          label="Time to find it"
        />
        <Metric
          icon="scale"
          value={solution.verified ? 'Match' : 'Differs'}
          label={`Classical Dijkstra: ${solution.classical_length} steps`}
          tone={solution.verified ? 'ok' : 'bad'}
        />
      </div>

      <p className="hint">
        Each qubit is one left/right choice at a junction (the maze has {maze.decision_nodes} junctions and dead ends).
        Every round marks only routes shorter than the previous result, until none remain. Best bitstring:{' '}
        <code className="bits">{solution.bitstring}</code>
      </p>

      <h3 className="section-title">Routes to the exit</h3>
      <p className="hint">Click a route to show it on the maze.</p>
      <div className="table-scroll routes-scroll">
        <table className="data-table">
          <thead>
            <tr><th>Bitstring</th><th>Steps</th></tr>
          </thead>
          <tbody>
            {routes.map((r) => (
              <tr
                key={r.bits}
                className={`clickable${r.bits === selectedBits ? ' selected' : ''}`}
                onClick={() => onSelectRoute(r.bits)}
                aria-selected={r.bits === selectedBits}
              >
                <td><code className="bits">{r.bits}</code></td>
                <td>
                  {r.length === solution.length && <span className="badge ok" title="Shortest route"><Icon name="check" size={12} />shortest</span>}
                  {r.length}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <details className="explain">
        <summary>How to read this</summary>
        <div className="explain-body">
          <h4>What is a round?</h4>
          <p>
            Grover can only boost routes we mark, and we do not know the shortest route in advance. So the search
            improves step by step. Round 1 marks every route that reaches the exit and measures one random route.
            Each next round marks only routes <em>shorter</em> than the last result and measures again. When a round
            finds nothing shorter, the last route found is the shortest.
          </p>
          <p>
            The number of rounds depends on the maze and on luck (each measurement picks a random marked route), not
            on how you played. A lucky early pick near the shortest route means fewer rounds.
          </p>
          <h4>What is “repeat × N”?</h4>
          <p>
            One Grover iteration is the oracle (flips the sign of the marked routes) followed by the diffuser
            (boosts whatever was flipped). The circuit draws that block once with “repeat × N” around it, where N
            is the number of iterations in the round.
          </p>
          <p>
            N is chosen so the chance of measuring a marked route peaks, about (π/4)·√(candidates ÷ marked). Early
            rounds have many marked routes, so few repeats. Later rounds have fewer, so many more repeats. Too few or
            too many both lower the odds, as the probability curve shows.
          </p>
        </div>
      </details>
    </Card>
  )
}
