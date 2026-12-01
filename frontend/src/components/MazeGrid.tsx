import { useMemo } from 'react'
import type { MazeData, Pt } from '../types'
import { inShape, key } from '../utils/maze'
import { routePath, wallPath } from '../utils/mazeSvg'

interface Props {
  maze: MazeData
  userPath: Pt[]
  groverPath: Pt[]
  loading: boolean
  onCellClick: (r: number, c: number) => void
}

// Line maze in an SVG where 1 unit = 1 cell. Walls sit on cell edges, routes are
// lines through cell centres, and moving one cell is one step.

export default function MazeGrid({ maze, userPath, groverPath, loading, onCellClick }: Props) {
  const walls = useMemo(() => wallPath(maze), [maze])
  const head = userPath[userPath.length - 1] ?? maze.start

  const cells = []
  for (let r = 0; r < maze.height; r++) {
    for (let c = 0; c < maze.width; c++) {
      if (!inShape(maze, [r, c])) continue
      cells.push(
        <g key={key([r, c])} className="cell" onClick={() => onCellClick(r, c)}>
          <rect x={c} y={r} width={1} height={1} />
          <circle cx={c + 0.5} cy={r + 0.5} r={0.05} />
        </g>,
      )
    }
  }

  return (
    <>
      <div className="maze-wrap" style={{ maxWidth: `min(${maze.width * 40}px, ${(85 * maze.width) / maze.height}vh)` }} aria-busy={loading}>
        <svg
          className={`maze${loading ? ' loading' : ''}`}
          viewBox={`-0.1 -0.1 ${maze.width + 0.2} ${maze.height + 0.2}`}
          role="img"
          aria-label={`Maze, ${maze.width} by ${maze.height} cells`}
        >
          {cells}
          <g className="overlay">
            {/* Grover is wider and underneath, so both stay visible where they overlap */}
            <path d={routePath(groverPath)} className="route grover" />
            <path d={routePath(userPath)} className="route user" />
            <circle cx={maze.start[1] + 0.5} cy={maze.start[0] + 0.5} r={0.34} className="start" />
            <circle cx={maze.goal[1] + 0.5} cy={maze.goal[0] + 0.5} r={0.34} className="goal" />
            <circle cx={head[1] + 0.5} cy={head[0] + 0.5} r={0.16} className="head" />
            <path d={walls} className="walls" />
          </g>
        </svg>
        {loading && (
          <div className="maze-loading" role="status">
            <span className="spinner" />
            Generating maze…
          </div>
        )}
      </div>
      <div className="legend">
        <span><i style={{ background: 'var(--start)' }} />Start</span>
        <span><i style={{ background: 'var(--goal)' }} />Exit</span>
        <span><i style={{ background: 'var(--user)' }} />You and your path</span>
        <span><i style={{ background: 'var(--grover)' }} />Grover path</span>
      </div>
      <p className="hint">Each dot is one step. Use the arrow keys, or click the next dot, to move. Moving back the way you came undoes that step; click any point on your path to undo back to it.</p>
    </>
  )
}
