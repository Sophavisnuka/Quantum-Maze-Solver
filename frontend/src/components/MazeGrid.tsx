import { useMemo, type ReactNode } from 'react'
import type { MazeData, Pt } from '../types'
import { inShape, key } from '../utils/maze'
import { routePath, wallPath } from '../utils/mazeSvg'
import { Card } from './ui'

interface Props {
  maze: MazeData
  userPath: Pt[]
  groverPath: Pt[]
  loading: boolean
  onCellClick: (r: number, c: number) => void
  controls?: ReactNode // settings, steps and actions shown above the maze
}

export default function MazeGrid({ maze, userPath, groverPath, loading, onCellClick, controls }: Props) {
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

  const toolbar = (
    <div className="head-tools">
      <div className="legend">
        <span><i className="dot" style={{ background: 'var(--start)' }} />Start</span>
        <span><i className="dot" style={{ background: 'var(--goal)' }} />Exit</span>
        <span><i className="line" style={{ background: 'var(--user)' }} />Your path</span>
        <span><i className="line thick" style={{ background: 'var(--grover)' }} />Grover's shortest path</span>
      </div>
    </div>
  )

  return (
    <Card title="Maze Explorer" icon="route" actions={toolbar} className="maze-card">
      {controls}
      <div className="maze-stage">
        <div className="maze-viewport">
          <div
            className="maze-wrap"
            style={{ width: `min(100%, ${maze.width * 64}px, ${(78 * maze.width) / maze.height}vh)` }}
            aria-busy={loading}
          >
            <svg
              className={`maze${loading ? ' loading' : ''}`}
              viewBox={`-0.1 -0.1 ${maze.width + 0.2} ${maze.height + 0.2}`}
              role="img"
              aria-label={`Maze, ${maze.width} by ${maze.height} cells`}
            >
              {cells}
              <g className="overlay">
                <path d={routePath(groverPath)} className="route grover" />
                <path d={routePath(userPath)} className="route user" />
                <circle cx={maze.start[1] + 0.5} cy={maze.start[0] + 0.5} r={0.34} className="start" />
                <circle cx={maze.goal[1] + 0.5} cy={maze.goal[0] + 0.5} r={0.34} className="goal" />
                <circle cx={head[1] + 0.5} cy={head[0] + 0.5} r={0.16} className="head" />
                <path d={walls} className="walls" />
              </g>
            </svg>
          </div>
        </div>
        {loading && (
          <div className="maze-loading" role="status">
            <span className="spinner" />
            Generating maze…
          </div>
        )}
      </div>
    </Card>
  )
}
