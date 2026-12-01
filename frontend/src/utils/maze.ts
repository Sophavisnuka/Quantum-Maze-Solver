import type { MazeData, Pt } from '../types'

export const key = (p: Pt) => `${p[0]},${p[1]}`

export const randomSeed = () => Math.floor(Math.random() * 100000)

export const samePoint = (a: Pt, b: Pt) => a[0] === b[0] && a[1] === b[1]

/** Directions in the same order as the backend bits: N=1, E=2, S=4, W=8. */
export const DIRS: Pt[] = [[-1, 0], [0, 1], [1, 0], [0, -1]]

export const hasOpening = (maze: MazeData, [r, c]: Pt, dir: number) => ((maze.cells[r]?.[c] ?? 0) & (1 << dir)) !== 0

/** Every cell of a maze has at least one opening, so a closed box is outside its shape. */
export const inShape = (maze: MazeData, [r, c]: Pt) => (maze.cells[r]?.[c] ?? 0) !== 0

/** The neighbouring cell in direction `dir`, or null when a wall is in the way. */
export function neighbour(maze: MazeData, from: Pt, dir: number): Pt | null {
  if (!hasOpening(maze, from, dir)) return null
  return [from[0] + DIRS[dir][0], from[1] + DIRS[dir][1]]
}

/**
 * Every cell you can jump to in a straight line from `from`, with the cells walked to get there
 * (the target is last). A run stops at a wall, at a cell already on your trail, and at the exit.
 */
export function straightRuns(maze: MazeData, from: Pt, trail: Set<string>, goal: Pt): Map<string, Pt[]> {
  const runs = new Map<string, Pt[]>()
  if (samePoint(from, goal)) return runs
  for (let dir = 0; dir < 4; dir++) {
    const run: Pt[] = []
    let cur = from
    for (;;) {
      const next = neighbour(maze, cur, dir)
      if (!next || trail.has(key(next))) break
      run.push(next)
      runs.set(key(next), [...run])
      if (samePoint(next, goal)) break
      cur = next
    }
  }
  return runs
}

/** The furthest cell you can jump to in direction `dir`, or null. */
export function longestRun(runs: Map<string, Pt[]>, from: Pt, dir: number): Pt[] | null {
  let best: Pt[] | null = null
  for (const run of runs.values()) {
    const first = run[0]
    if (first[0] - from[0] === DIRS[dir][0] && first[1] - from[1] === DIRS[dir][1] && (!best || run.length > best.length)) {
      best = run
    }
  }
  return best
}
