// SVG path data for drawing a maze where 1 unit = 1 cell.
import type { MazeData, Pt } from '../types'
import { hasOpening, samePoint } from './maze'

/** Line through the centres of the visited cells. */
export const routePath = (route: Pt[]) => route.map(([r, c], i) => `${i ? 'L' : 'M'}${c + 0.5} ${r + 0.5}`).join('')

/** Every wall, each shared edge once, with gaps in the outer wall at the entrance and exit. */
export function wallPath(maze: MazeData): string {
  const d: string[] = []
  for (let r = 0; r < maze.height; r++) {
    for (let c = 0; c < maze.width; c++) {
      if (!hasOpening(maze, [r, c], 0) && !(r === 0 && samePoint([r, c], maze.start))) d.push(`M${c} ${r}h1`)
      if (!hasOpening(maze, [r, c], 3)) d.push(`M${c} ${r}v1`)
      if (c === maze.width - 1 && !hasOpening(maze, [r, c], 1)) d.push(`M${c + 1} ${r}v1`)
      if (r === maze.height - 1 && !hasOpening(maze, [r, c], 2) && !samePoint([r, c], maze.goal)) d.push(`M${c} ${r + 1}h1`)
    }
  }
  return d.join('')
}
