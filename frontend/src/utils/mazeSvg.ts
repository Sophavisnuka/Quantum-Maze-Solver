import type { MazeData, Pt } from '../types'
import { DIRS, hasOpening, inShape, samePoint } from './maze'

export const routePath = (route: Pt[]) => route.map(([r, c], i) => `${i ? 'L' : 'M'}${c + 0.5} ${r + 0.5}`).join('')

const GAP_ORDER = [0, 2, 3, 1]

function gapSide(maze: MazeData, [r, c]: Pt): number | undefined {
  return GAP_ORDER.find((d) => !inShape(maze, [r + DIRS[d][0], c + DIRS[d][1]]))
}

export function wallPath(maze: MazeData): string {
  const startGap = gapSide(maze, maze.start)
  const goalGap = gapSide(maze, maze.goal)
  const d: string[] = []
  for (let r = 0; r < maze.height; r++) {
    for (let c = 0; c < maze.width; c++) {
      if (!inShape(maze, [r, c])) continue
      const wall = (side: number) =>
        !hasOpening(maze, [r, c], side) &&
        !(side === startGap && samePoint([r, c], maze.start)) &&
        !(side === goalGap && samePoint([r, c], maze.goal))
      if (wall(0)) d.push(`M${c} ${r}h1`)
      if (wall(3)) d.push(`M${c} ${r}v1`)
      if (!inShape(maze, [r, c + 1]) && wall(1)) d.push(`M${c + 1} ${r}v1`)
      if (!inShape(maze, [r + 1, c]) && wall(2)) d.push(`M${c} ${r + 1}h1`)
    }
  }
  return d.join('')
}
