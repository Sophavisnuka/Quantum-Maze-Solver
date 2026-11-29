// Plain-language meaning of the histogram numbers of one round.

import type { Round, Solution } from '../types'

export function explainHistogram(solution: Solution, round: Round) {
  const { top, shots, distinct_outcomes: distinct, theory_p: theory } = round
  if (!top?.length || !shots || distinct == null || theory == null) return null
  const first = top[0]
  const percent = (count: number) => `${((count / shots) * 100).toFixed(1)}%`
  const each = (shots * theory) / round.marked
  const shown = top.reduce((sum, b) => sum + b.count, 0)
  const hidden = distinct - top.length

  return {
    row: `${first.count} (${percent(first.count)}) next to ${first.bits} means this bitstring came out ${first.count} times in ${shots} shots: ${first.count} ÷ ${shots} = ${percent(first.count)}.`,
    expected: `This round has ${round.marked} marked route${round.marked === 1 ? '' : 's'} sharing a ${(theory * 100).toFixed(1)}% chance, so each should get about ${shots} × ${(theory * 100).toFixed(1)}% ÷ ${round.marked} ≈ ${Math.round(each)} shots (${percent(each)}). Real counts differ a little because measurement is random.`,
    distinct:
      `${distinct} distinct outcomes means ${distinct} different bitstrings appeared at least once, out of ${solution.search_space.toLocaleString()} possible. ` +
      (hidden > 0
        ? `The chart lists the ${top.length} most frequent; the other ${hidden} share the remaining ${shots - shown} shots.`
        : 'All of them are listed.'),
  }
}
