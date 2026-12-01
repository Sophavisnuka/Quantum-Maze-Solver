import { useMemo, useRef, useState, type ReactNode } from 'react'
import type { MazeData, Pt } from '../types'
import { inShape, key } from '../utils/maze'
import { routePath, wallPath } from '../utils/mazeSvg'
import { Card, Icon } from './ui'

interface Props {
  maze: MazeData
  userPath: Pt[]
  groverPath: Pt[]
  loading: boolean
  onCellClick: (r: number, c: number) => void
  controls?: ReactNode // settings, steps and actions shown above the maze
}

const ZOOMS = [1, 1.25, 1.5, 2, 2.5, 3]

export default function MazeGrid({ maze, userPath, groverPath, loading, onCellClick, controls }: Props) {
  const walls = useMemo(() => wallPath(maze), [maze])
  const head = userPath[userPath.length - 1] ?? maze.start
  const viewport = useRef<HTMLDivElement>(null)
  const [zoomIdx, setZoomIdx] = useState(0)
  const zoom = ZOOMS[zoomIdx]

  // Keep the point in the middle of the view in the middle while zooming.
  const setZoom = (next: number) => {
    const el = viewport.current
    const i = Math.max(0, Math.min(ZOOMS.length - 1, next))
    if (!el || i === zoomIdx) return setZoomIdx(i)
    const ratio = ZOOMS[i] / zoom
    const cx = (el.scrollLeft + el.clientWidth / 2) * ratio
    const cy = (el.scrollTop + el.clientHeight / 2) * ratio
    setZoomIdx(i)
    requestAnimationFrame(() => el.scrollTo(cx - el.clientWidth / 2, cy - el.clientHeight / 2))
  }
  const center = () => {
    const el = viewport.current
    if (el) el.scrollTo({ left: (el.scrollWidth - el.clientWidth) / 2, top: (el.scrollHeight - el.clientHeight) / 2, behavior: 'smooth' })
  }
  const resetView = () => {
    setZoomIdx(0)
    requestAnimationFrame(() => viewport.current?.scrollTo(0, 0))
  }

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
      <div className="toolbar" role="toolbar" aria-label="Maze view">
        <button className="icon-btn" onClick={() => setZoom(zoomIdx + 1)} disabled={zoomIdx === ZOOMS.length - 1} title="Zoom in" aria-label="Zoom in"><Icon name="zoomIn" /></button>
        <button className="icon-btn" onClick={() => setZoom(zoomIdx - 1)} disabled={zoomIdx === 0} title="Zoom out" aria-label="Zoom out"><Icon name="zoomOut" /></button>
        <button className="icon-btn" onClick={center} disabled={zoomIdx === 0} title="Center maze" aria-label="Center maze"><Icon name="center" /></button>
        <button className="icon-btn" onClick={resetView} title="Reset view" aria-label="Reset view"><Icon name="reset" /></button>
        <span className="zoom-level">{Math.round(zoom * 100)}%</span>
      </div>
    </div>
  )

  return (
    <Card title="Maze Explorer" icon="route" actions={toolbar} className="maze-card">
      {controls}
      <div className="maze-stage">
        <div className="maze-viewport" ref={viewport}>
          <div
            className="maze-wrap"
            style={{ width: `min(${zoom * 100}%, ${zoom * maze.width * 64}px, ${(zoom * 78 * maze.width) / maze.height}vh)` }}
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
