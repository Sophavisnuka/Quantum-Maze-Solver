// The steps of the circuit animation for one Grover round.
// Circuit columns: 0 = H, 1 = oracle, 2 = H, 3 = diffuser, 4 = H, 5 = measure.

import type { Round, Solution } from '../types'
import { explainHistogram } from './histogram'

export interface CircuitStep {
  title: string
  caption: string
  /** Columns being applied now. */
  lit: number[]
  /** Last column built so far (-1 = bare wires). */
  reached: number
  iteration: number
  probability: number
  /** Measured bitstring, shown at the end of the wires. */
  bits?: string
  /** Shots counted so far; the histogram is shown when set. */
  collected?: number
  /** How long to hold the step when playing, in ms. */
  hold: number
}

const DETAILED_ITERATIONS = 2 // shown gate by gate

export function buildCircuitSteps(solution: Solution, round: Round): CircuitStep[] {
  const N = solution.search_space
  const n = solution.qubits
  const k = round.iterations
  const theta = Math.asin(Math.sqrt(round.marked / N))
  const chance = (j: number) => Math.sin((2 * j + 1) * theta) ** 2

  const steps: CircuitStep[] = [
    {
      title: 'the qubits',
      caption: `${n} qubits, one per turn choice, all start at 0.`,
      lit: [],
      reached: -1,
      iteration: 0,
      // measuring now always gives all zeros, which counts only if that is a marked route
      probability: solution.routes?.some((r) => !r.bits.includes('1') && r.length < (round.threshold ?? Infinity)) ? 1 : 0,
      hold: 2500,
    },
    {
      title: 'Hadamard gates',
      caption: `An H on every qubit creates an equal superposition of all ${N.toLocaleString()} bitstrings.`,
      lit: [0],
      reached: 0,
      iteration: 0,
      probability: chance(0),
      hold: 3000,
    },
  ]

  for (let j = 1; j <= k; j++) {
    if (j <= DETAILED_ITERATIONS) {
      const before = { iteration: j, probability: chance(j - 1), hold: 2500 }
      steps.push(
        { ...before, title: 'oracle', caption: `The oracle flips the sign of the marked bitstrings (${round.marked} this round). The chance of measuring them does not change yet.`, lit: [1], reached: 1 },
        { ...before, title: 'Hadamard gates', caption: 'H on every qubit changes the basis, so the next block can act around the average.', lit: [2], reached: 2 },
        { ...before, title: 'diffuser', caption: 'The middle of the diffuser flips the sign of every state except all zeros.', lit: [3], reached: 3 },
        { ...before, probability: chance(j), title: 'Hadamard gates', caption: 'The last H changes the basis back. H, diffuser, H together reflect every amplitude about the average, so the marked ones grow.', lit: [4], reached: 4 },
      )
    } else {
      steps.push({
        title: 'repeating',
        caption: `The same block runs again. It is applied ${k} times in total, chosen so the chance of success peaks.`,
        lit: [1, 2, 3, 4],
        reached: 4,
        iteration: j,
        probability: chance(j),
        hold: j === k ? 1800 : Math.max(120, Math.min(700, 5000 / k)),
      })
    }
  }

  const end = { iteration: k, reached: 5, probability: chance(k) }
  steps.push({
    ...end,
    title: 'measurement (one shot)',
    caption: `Measuring turns each qubit into 0 or 1, so one run of the circuit gives one bitstring${round.found_bits ? `, for example ${round.found_bits}` : ''}. Read it right to left, starting at q0: 0 = first exit, 1 = second.`,
    lit: [5],
    bits: round.found_bits,
    hold: 5000,
  })

  const text = explainHistogram(solution, round)
  const shots = round.shots
  if (!text || !shots) return steps
  const after = { ...end, lit: [], bits: round.found_bits }
  for (const share of [0.1, 0.35, 0.65]) {
    const collected = Math.round(shots * share)
    steps.push({
      ...after,
      collected,
      title: `repeating the shots (${collected} of ${shots})`,
      caption: `One result is not enough to see the pattern, so the circuit is run ${shots} times. Each result adds 1 to its bar. (The order shots arrived in is illustrative; the final counts are real.)`,
      hold: 1500,
    })
  }
  const full = { ...after, collected: shots, hold: 7000 }
  steps.push(
    { ...full, title: 'reading a row', caption: text.row },
    { ...full, title: 'why that number', caption: text.expected },
    { ...full, title: 'distinct outcomes', caption: text.distinct },
    {
      ...full,
      title: 'the result',
      caption: round.found_bits
        ? `Marked routes took ${(round.p_marked * 100).toFixed(1)}% of the shots (theory ${((round.theory_p ?? 0) * 100).toFixed(1)}%). The app keeps the most frequent marked one: ${round.found_bits}, ${round.found_length} steps.`
        : 'No marked route came out this time.',
    },
  )
  return steps
}
