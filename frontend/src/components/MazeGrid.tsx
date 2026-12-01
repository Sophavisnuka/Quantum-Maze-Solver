import { useMemo, useState } from 'react'
import type { MazeData, Pt } from '../types'
import { inShape, key } from '../utils/maze'
import { routePath, wallPath } from '../utils/mazeSvg'

interface Props {
  maze: MazeData
  userPath: Pt[]
  groverPath: Pt[]
  /** Cells you can jump to in a straight line, with the cells walked to get there. */
  runs: Map<string, Pt[]>
  loading: boolean
  won: boolean
  onCellClick: (r: number, c: number) => void
}

// Line maze in an SVG where 1 unit = 1 cell. Walls sit on cell edges, routes are lines
// through cell centres, and moving one cell is one step. The SVG scales to fill the stage.

export default function MazeGrid({ maze, userPath, groverPath, runs, loading, won, onCellClick }: Props) {
  const walls = useMemo(() => wallPath(maze), [maze])
  const head = userPath[userPath.length - 1] ?? maze.start
  const [hover, setHover] = useState<string | null>(null)
  const preview = hover ? runs.get(hover) : undefined
  const target = preview?.[preview.length - 1]

  const cells = []
  for (let r = 0; r < maze.height; r++) {
    for (let c = 0; c < maze.width; c++) {
      if (!inShape(maze, [r, c])) continue
      const k = key([r, c])
      cells.push(
        <g
          key={k}
          className={`cell${runs.has(k) ? ' reach' : ''}`}
          onClick={() => onCellClick(r, c)}
          onMouseEnter={() => setHover(k)}
        >
          <rect x={c} y={r} width={1} height={1} />
          <circle cx={c + 0.5} cy={r + 0.5} r={runs.has(k) ? 0.08 : 0.05} />
        </g>,
      )
    }
  }

  return (
    <div className="maze-stage" aria-busy={loading}>
      <svg
        className={`maze${loading ? ' loading' : ''}${won ? ' won' : ''}`}
        viewBox={`-0.1 -0.1 ${maze.width + 0.2} ${maze.height + 0.2}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={`Maze, ${maze.width} by ${maze.height} cells`}
        onMouseLeave={() => setHover(null)}
      >
        <g>{cells}</g>
        <g className="overlay">
          {/* Grover is wider and underneath, so both stay visible where they overlap */}
          <path d={routePath(groverPath)} className="route grover" />
          <path d={routePath(userPath)} className="route user" />
          {preview && <path d={routePath([head, ...preview])} className="route preview" />}
          <circle cx={maze.start[1] + 0.5} cy={maze.start[0] + 0.5} r={0.3} className="start" />
          <circle cx={maze.goal[1] + 0.5} cy={maze.goal[0] + 0.5} r={0.3} className="goal" />
          {won && <circle cx={maze.goal[1] + 0.5} cy={maze.goal[0] + 0.5} r={0.3} className="goal-burst" />}
          <circle cx={head[1] + 0.5} cy={head[0] + 0.5} r={0.18} className="head" />
          <path d={walls} className="walls" />
          {preview && target && (
            <g className="preview-tag" transform={`translate(${target[1] + 0.5} ${target[0] < 1 ? target[0] + 1.45 : target[0] - 0.05})`}>
              <rect x={-0.4} y={-0.32} width={0.8} height={0.32} rx={0.06} />
              <text y={-0.09} textAnchor="middle">+{preview.length}</text>
            </g>
          )}
        </g>
      </svg>
      {loading && (
        <div className="maze-loading" role="status">
          <span className="spinner" />
          Generating maze…
        </div>
      )}
    </div>
  )
}
