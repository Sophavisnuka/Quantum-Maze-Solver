import { useMemo, useRef, useState, type PointerEvent } from 'react'
import type { MazeData, Pt } from '../types'
import { inShape, key } from '../utils/maze'
import { routePath, wallPath } from '../utils/mazeSvg'

interface Props {
  maze: MazeData
  userPath: Pt[]
  groverPath: Pt[]
  runs: Map<string, Pt[]>
  loading: boolean
  won: boolean
  onCellClick: (r: number, c: number) => void
  onDragStart: () => void
  onDragCells: (cells: Pt[]) => void
}

export default function MazeGrid({ maze, userPath, groverPath, runs, loading, won, onCellClick, onDragStart, onDragCells }: Props) {
  const walls = useMemo(() => wallPath(maze), [maze])
  const head = userPath[userPath.length - 1] ?? maze.start
  const [hover, setHover] = useState<string | null>(null)
  const preview = hover ? runs.get(hover) : undefined
  const target = preview?.[preview.length - 1]
  const drag = useRef<{ id: number; start: Pt; last: [number, number]; moved: boolean } | null>(null)

  const toMaze = (e: PointerEvent<SVGSVGElement>): [number, number] | null => {
    const m = e.currentTarget.getScreenCTM()
    if (!m) return null
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse())
    return [pt.y, pt.x]
  }

  const cellAt = ([y, x]: [number, number]): Pt | null => {
    const cell: Pt = [Math.floor(y), Math.floor(x)]
    return inShape(maze, cell) ? cell : null
  }

  const onPointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (loading || e.button !== 0) return
    const pos = toMaze(e)
    const start = pos && cellAt(pos)
    if (!pos || !start) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { id: e.pointerId, start, last: pos, moved: false }
    onDragStart()
  }

  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const pos = toMaze(e)
    if (!pos) return
    const [y0, x0] = d.last
    const steps = Math.ceil(Math.hypot(pos[0] - y0, pos[1] - x0) / 0.2)
    const cells: Pt[] = []
    for (let i = 1; i <= steps; i++) {
      const cell = cellAt([y0 + ((pos[0] - y0) * i) / steps, x0 + ((pos[1] - x0) * i) / steps])
      const prev = cells[cells.length - 1] ?? (d.moved ? null : d.start)
      if (cell && !(prev && prev[0] === cell[0] && prev[1] === cell[1])) cells.push(cell)
    }
    d.last = pos
    if (cells.length === 0) return
    if (!d.moved) {
      d.moved = true
      cells.unshift(d.start)
    }
    setHover(null)
    onDragCells(cells)
  }

  const onPointerUp = (e: PointerEvent<SVGSVGElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    if (!d.moved) onCellClick(d.start[0], d.start[1])
  }

  const cells = []
  for (let r = 0; r < maze.height; r++) {
    for (let c = 0; c < maze.width; c++) {
      if (!inShape(maze, [r, c])) continue
      const k = key([r, c])
      cells.push(
        <g
          key={k}
          className={`cell${runs.has(k) ? ' reach' : ''}`}
          onMouseEnter={() => { if (!drag.current) setHover(k) }}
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
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <g>{cells}</g>
        <g className="overlay">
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
