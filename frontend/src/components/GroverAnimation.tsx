import { useEffect, useMemo, useRef, useState } from 'react'
import type { MazeData, Route, Solution } from '../types'
import { buildFrames, type Frame } from '../utils/groverFrames'
import { routePath, wallPath } from '../utils/mazeSvg'

interface Props {
  solution: Solution
  routes: Route[]
  maze: MazeData
  onClose: () => void
}

const MAX_ROUTE_BARS = 6
const SPEEDS = [0.5, 1, 2, 4]
/** One colour per charted route, shared by its bar and its line on the maze. */
const COLORS = ['#e8a400', '#d946ef', '#0ea5e9', '#16a34a', '#f97316', '#8b5cf6']
const UNIT = 1000 // slider length of one round

export default function GroverAnimation({ solution, routes, maze, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const frames = useMemo(() => buildFrames(solution, routes), [solution, routes])
  const walls = useMemo(() => wallPath(maze), [maze])
  // Chart the routes that get measured plus the shortest others, in bitstring order
  // so their position does not give away which is shortest.
  const bars = useMemo(() => {
    const found = new Set(solution.rounds.map((r) => r.found_bits))
    return [...routes]
      .sort((a, b) => Number(found.has(b.bits)) - Number(found.has(a.bits)) || a.length - b.length)
      .slice(0, MAX_ROUTE_BARS)
      .sort((a, b) => a.bits.localeCompare(b.bits))
  }, [solution, routes])
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(true)
  const [speed, setSpeed] = useState(1)
  const frame = frames[index]
  const last = frames.length - 1

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal()
  }, [])

  useEffect(() => {
    if (!playing || index >= last) return
    const t = setTimeout(() => setIndex(index + 1), frame.hold / speed)
    return () => clearTimeout(t)
  }, [playing, index, last, frame, speed])

  const go = (i: number) => {
    setPlaying(false)
    setIndex(Math.max(0, Math.min(last, i)))
  }
  const restart = () => {
    setIndex(0)
    setPlaying(true)
  }
  const togglePlay = () => {
    if (index >= last) restart()
    else setPlaying(!playing)
  }
  // Every round gets the same length on the slider, however many frames it has.
  // A round ends on its measurement, so each marker is that round's result.
  const timeline = useMemo(() => {
    const rounds = solution.rounds.length
    const positions = frames.map((f, i) => {
      if (f.kind === 'start') return 0
      if (f.kind === 'done') return (rounds + 1) * UNIT
      const inRound = frames.filter((g) => g.round === f.round)
      const k = i - frames.indexOf(inRound[0])
      const r = solution.rounds.findIndex((rd) => rd.round === f.round)
      return Math.round((r + (k + 1) / inRound.length) * UNIT)
    })
    const marks = frames.flatMap((f, i) =>
      f.kind === 'iteration' || f.kind === 'superposition'
        ? []
        : [{ index: i, at: positions[i] / ((rounds + 1) * UNIT), label: f.kind === 'start' ? 'Start' : f.kind === 'done' ? 'Result' : `R${f.round}` }],
    )
    return { positions, marks, max: (rounds + 1) * UNIT }
  }, [frames, solution])
  const scrub = (value: number) => {
    const distance = timeline.positions.map((p) => Math.abs(p - value))
    go(distance.indexOf(Math.min(...distance)))
  }
  // jump to the next superposition, measurement or final frame
  const skip = () => {
    const i = frames.findIndex((f, k) => k > index && f.kind !== 'iteration')
    go(i < 0 ? last : i)
  }

  return (
    <dialog ref={dialog} className="anim" onClose={onClose} aria-labelledby="anim-title">
      <header>
        <h2 id="anim-title">{frame.title}</h2>
        <button onClick={onClose}>Close</button>
      </header>
      <p className="anim-caption">{frame.caption}</p>

      <div className="anim-body">
        <figure className="anim-maze">
          <MazeView maze={maze} walls={walls} routes={routes} bars={bars} frame={frame} speed={speed} />
          <figcaption>
            <span>Each colour is the route with the same colour bar</span>
            <span><i className="best" />best so far</span>
          </figcaption>
        </figure>
        <AmplitudeChart frame={frame} bars={bars} searchSpace={solution.search_space} />
      </div>

      <div className="anim-meter">
        <span>Chance of measuring a marked route</span>
        <div><i style={{ width: `${frame.probability * 100}%` }} /></div>
        <b>{frame.round == null ? '–' : `${(frame.probability * 100).toFixed(1)}%`}</b>
      </div>

      <div className="anim-controls">
        <button className="primary" onClick={togglePlay}>{playing && index < last ? 'Pause' : 'Play'}</button>
        <button onClick={restart} disabled={index === 0}>Restart</button>
        <button onClick={() => go(index - 1)} disabled={index === 0}>Back</button>
        <button onClick={() => go(index + 1)} disabled={index === last}>Next</button>
        <button onClick={skip} disabled={index === last}>Skip ahead</button>
        <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))} aria-label="Speed">
          {SPEEDS.map((s) => <option key={s} value={s}>{s}×</option>)}
        </select>
        <div className="anim-slider">
          <input type="range" min={0} max={timeline.max} value={timeline.positions[index]} onChange={(e) => scrub(Number(e.target.value))} aria-label="Position" />
          <div className="anim-marks">
            {timeline.marks.map((m) => (
              <button
                key={m.label}
                className={index === m.index ? 'current' : ''}
                // 8px is half the slider thumb, so the label sits under it
                style={{ left: `calc(${m.at * 100}% + ${8 - m.at * 16}px)` }}
                onClick={() => go(m.index)}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </div>
      <p className="anim-note">
        A visualisation of the maths behind this solve. A real quantum computer cannot show its amplitudes while running; only the measurement is visible.
      </p>
    </dialog>
  )
}

interface MazeViewProps {
  maze: MazeData
  walls: string
  routes: Route[]
  bars: Route[]
  frame: Frame
  speed: number
}

/** The maze during a frame: marked routes grow with their amplitude until one is measured. */
function MazeView({ maze, walls, routes, bars, frame, speed }: MazeViewProps) {
  const searching = frame.kind === 'superposition' || frame.kind === 'iteration'
  const measuring = frame.kind === 'measure'
  const best = searching ? frame.route : null
  return (
    <svg className="maze" viewBox={`-0.1 -0.1 ${maze.width + 0.2} ${maze.height + 0.2}`} role="img" aria-label="Maze with the routes of this stage">
      {(searching || measuring) &&
        routes.filter((r) => frame.markedBits.has(r.bits)).map((r) => {
          const slot = bars.findIndex((b) => b.bits === r.bits)
          const picked = measuring && frame.route?.bits === r.bits
          // shift each route a little so shared corridors show every colour
          const shift = slot < 0 ? 0 : (slot - (bars.length - 1) / 2) * 0.07
          const d = routePath(r.path)
          // glide for as long as the frame is on screen, so the lines never sit still
          // (a measurement is quick, so jumping to a round's result shows it at once)
          const glide = { transitionDuration: `${measuring ? 600 : frame.hold / speed}ms`, stroke: COLORS[slot] }
          const opacity = measuring ? (picked ? 1 : 0) : 0.55 + 0.45 * frame.probability
          return (
            // keyed by round so every round walks again from the start
            <g key={`${frame.round}-${r.bits}`} transform={`translate(${shift} ${shift})`} className="walker" style={{ opacity }}>
              <path d={d} pathLength={1} className="route grover trail" style={{ ...glide, strokeDashoffset: 1 - frame.progress, strokeWidth: picked ? 0.28 : 0.07 + 0.08 * frame.probability }} />
              {/* a zero-length dash with round caps: the dot at the head of the line */}
              <path d={d} pathLength={1} className="route grover head-dot" style={{ ...glide, strokeDashoffset: -frame.progress }} />
            </g>
          )
        })}
      {best && <path d={routePath(best.path)} className="route best" />}
      {frame.kind === 'done' && frame.route && (
        <path d={routePath(frame.route.path)} pathLength={1} className="route grover draw" style={{ animationDuration: `${2.5 / speed}s` }} />
      )}
      <circle cx={maze.start[1] + 0.5} cy={maze.start[0] + 0.5} r={0.22} className="start" />
      <circle cx={maze.goal[1] + 0.5} cy={maze.goal[0] + 0.5} r={0.22} className="goal" />
      <path d={walls} className="walls" />
    </svg>
  )
}

/** One bar per route plus one bar standing for every other bitstring. */
function AmplitudeChart({ frame, bars, searchSpace }: { frame: Frame; bars: Route[]; searchSpace: number }) {
  const w = 480
  const h = 280
  const zero = 138
  const reach = 108 // pixels for the largest amplitude
  const slot = w / (bars.length + 1)
  const px = (a: number) => (a / frame.scale) * reach

  const bar = (i: number, amp: number, cls: string, label: string, sub: string, fill?: string) => {
    const size = Math.max(1.5, Math.abs(px(amp)))
    const mid = i * slot + slot / 2
    return (
      <g key={i}>
        <rect x={mid - slot * 0.32} width={slot * 0.64} y={amp >= 0 ? zero - size : zero} height={size} className={cls} style={{ fill }} />
        <text x={mid} y={h - 18} textAnchor="middle">{label}</text>
        <text x={mid} y={h - 4} textAnchor="middle">{sub}</text>
      </g>
    )
  }

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="anim-chart" role="img" aria-label="Amplitude of each bitstring">
      <text x={0} y={12}>Amplitude (coloured = marked, grey = not marked)</text>
      {bars.map((r, i) => {
        const isMarked = frame.markedBits.has(r.bits)
        const cls = `${isMarked ? 'marked' : 'other'}${frame.route?.bits === r.bits ? ' picked' : ''}`
        // the oracle uses every length; a tick shows which ones were measured
        const length = frame.kind === 'start' ? '' : `${r.length} steps${frame.measured.has(r.bits) ? ' ✓' : ''}`
        return bar(i, isMarked ? frame.marked : frame.unmarked, cls, `route ${'ABCDEF'[i]}`, length, isMarked ? COLORS[i] : undefined)
      })}
      {bar(bars.length, frame.unmarked, 'other', 'each other', `×${(searchSpace - bars.length).toLocaleString()}`)}
      <line x1={0} x2={w} y1={zero} y2={zero} className="axis" />
      {frame.mean != null && <line x1={0} x2={w} y1={zero - px(frame.mean)} y2={zero - px(frame.mean)} className="mean" />}
    </svg>
  )
}
