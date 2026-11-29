// Turns a solve result into the frames of the step-by-step animation.
//
// Grover keeps every marked bitstring at one amplitude and every unmarked one at
// another, so both follow from the rotation angle and need no simulation here:
//   after j iterations: marked = sin((2j+1)θ)/√M, unmarked = cos((2j+1)θ)/√(N−M)

import type { Route, Solution } from '../types'

export interface Frame {
  kind: 'start' | 'superposition' | 'iteration' | 'measure' | 'done'
  title: string
  caption: string
  round: number | null
  /** Amplitude of each marked / unmarked bitstring. */
  marked: number
  unmarked: number
  /** Bitstrings the oracle marks in this round. */
  markedBits: Set<string>
  /** Largest amplitude in this round, to scale the chart. */
  scale: number
  probability: number
  /** Measured route: this round's result, or the best from earlier rounds. */
  route: Route | null
  /** How much of each marked route is drawn on the maze (0 to 1). */
  progress: number
  /** Routes measured so far; only their lengths are known. */
  measured: Set<string>
  /** Average amplitude (what the diffuser reflects about), when it should be drawn. */
  mean: number | null
  /** How long to hold the frame when playing, in ms. */
  hold: number
}

const DETAILED_ITERATIONS = 2 // shown as separate oracle and diffuser frames

export function buildFrames(solution: Solution, routes: Route[]): Frame[] {
  const N = solution.search_space
  const total = N.toLocaleString()
  const flat = 1 / Math.sqrt(N)
  const byBits = new Map(routes.map((r) => [r.bits, r]))
  const base = {
    round: null,
    marked: flat,
    unmarked: flat,
    markedBits: new Set<string>(),
    scale: flat,
    probability: 0,
    route: null,
    progress: 0,
    measured: new Set<string>(),
    mean: null,
  }

  // Nothing is drawn on the maze until Grover has measured something.
  const frames: Frame[] = [
    {
      ...base,
      kind: 'start',
      title: 'Start: nothing found yet',
      caption: `The maze is empty: we do not know the way yet. With ${solution.qubits} qubits there are ${total} bitstrings, each one a list of turn choices. Only ${routes.length} of them reach the exit, and Grover has to dig them out.`,
      marked: 0,
      unmarked: 0,
      hold: 4000,
    },
  ]

  let best: Route | null = null
  let measured = new Set<string>()
  for (const rd of solution.rounds) {
    const M = rd.marked
    const theta = Math.asin(Math.sqrt(M / N))
    const markedBits = new Set(routes.filter((r) => rd.threshold == null || r.length < rd.threshold).map((r) => r.bits))
    const amps = (j: number) => ({
      marked: Math.sin((2 * j + 1) * theta) / Math.sqrt(M),
      unmarked: N > M ? Math.cos((2 * j + 1) * theta) / Math.sqrt(N - M) : 0,
      probability: Math.sin((2 * j + 1) * theta) ** 2,
    })
    const shared = { round: rd.round, markedBits, scale: Math.max(1 / Math.sqrt(M), flat), route: best, progress: 0, measured, mean: null }
    const goal = rd.threshold == null ? 'reach the exit' : `are shorter than ${rd.threshold} steps`

    frames.push({
      ...shared,
      ...amps(0),
      kind: 'superposition',
      title: `Round ${rd.round}: superposition`,
      caption: `Hadamard gates give all ${total} bitstrings the same amplitude, 1/√${N}. This round looks for routes that ${goal}: there are ${M}. Measuring now would hit one only ${((M / N) * 100).toFixed(2)}% of the time. On the maze, each marked route has a dot waiting at the start.`,
      hold: 3500,
    })

    for (let j = 1; j <= rd.iterations; j++) {
      const label = `Round ${rd.round}, iteration ${j} of ${rd.iterations}`
      if (j <= DETAILED_ITERATIONS) {
        const before = amps(j - 1)
        const mean = ((N - M) * before.unmarked - M * before.marked) / N
        frames.push({
          ...shared,
          ...before,
          marked: -before.marked,
          mean,
          kind: 'iteration',
          title: `${label}: oracle`,
          caption: 'The oracle flips the sign of the marked routes, so their bars point down. The probabilities have not changed yet. The dashed line is the new average of all amplitudes.',
          hold: 2800,
        })
        frames.push({
          ...shared,
          ...amps(j),
          mean,
          kind: 'iteration',
          title: `${label}: diffuser`,
          caption: 'The diffuser mirrors every bar around the dashed average. The flipped bars were far below it, so they jump up higher than before, while all the others shrink a little.',
          hold: 2800,
        })
      } else {
        frames.push({
          ...shared,
          ...amps(j),
          kind: 'iteration',
          title: label,
          caption: 'The same oracle and diffuser repeat. The marked routes gain amplitude, so their lines grow thicker and brighter as they head to the exit. (This shows likelihood: Grover does not walk the maze cell by cell.)',
          hold: j === rd.iterations ? 1800 : Math.max(120, Math.min(600, 5000 / rd.iterations)),
        })
      }
    }

    // spread the walk from start to exit evenly over the playing time of the iterations
    const iterations = frames.slice(frames.findLastIndex((f) => f.kind === 'superposition') + 1)
    const totalMs = iterations.reduce((sum, f) => sum + f.hold, 0)
    let elapsed = 0
    for (const f of iterations) {
      elapsed += f.hold
      f.progress = elapsed / totalMs
    }

    const found: Route | null = (rd.found_bits && byBits.get(rd.found_bits)) || null
    best = found ?? best
    if (found) measured = new Set([...measured, found.bits])
    frames.push({
      ...shared,
      ...amps(rd.iterations),
      route: found,
      progress: 1,
      measured,
      kind: 'measure',
      title: `Round ${rd.round}: measure`,
      caption: found
        ? `Over ${rd.shots} measurements, a marked route came out ${(rd.p_marked * 100).toFixed(1)}% of the time. The app keeps the most frequent one, ${found.bits}: ${found.length} steps.`
        : 'No marked route was measured this time, so the search tries again.',
      hold: 4500,
    })
  }

  frames.push({
    ...frames[frames.length - 1], // keep the last measured state on the chart
    round: null,
    mean: null,
    probability: 0,
    kind: 'done',
    title: 'Shortest route found',
    caption: `No route is shorter than ${solution.length} steps, so there is nothing left to mark and the search stops. (The program knows this because it built the oracle classically.) Shortest route: ${solution.bitstring}, ${solution.length} steps.`,
    route: byBits.get(solution.bitstring) ?? null,
    measured,
    hold: 3000,
  })
  return frames
}
