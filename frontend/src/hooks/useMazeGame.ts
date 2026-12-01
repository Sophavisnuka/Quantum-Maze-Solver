import { useCallback, useEffect, useMemo, useState } from 'react'
import { fetchMaze, fetchSolution } from '../api/maze'
import { SHAPES } from '../config'
import type { MazeData, Pt, Shape, Solution, Verdict } from '../types'
import { DIRS, key, longestRun, randomSeed, samePoint, straightRuns } from '../utils/maze'

// Arrow key -> index into DIRS (N, E, S, W)
const ARROWS: Record<string, number> = {
  ArrowUp: 0,
  ArrowRight: 1,
  ArrowDown: 2,
  ArrowLeft: 3,
}

export function useMazeGame() {
  const [shape, setShape] = useState<Shape>('rectangle')
  const [sizeIdx, setSizeIdx] = useState(SHAPES.rectangle.defaultSize)
  const [maxQubits, setMaxQubits] = useState(SHAPES.rectangle.sizes[SHAPES.rectangle.defaultSize].q)
  const [seed, setSeed] = useState(randomSeed)
  const [maze, setMaze] = useState<MazeData | null>(null)
  const [path, setPath] = useState<Pt[]>([])
  // Path length before each forward move or jump, so Undo can take back a whole jump.
  const [marks, setMarks] = useState<number[]>([])
  const [solution, setSolution] = useState<Solution | null>(null)
  const [showGrover, setShowGrover] = useState(false)
  const [roundIdx, setRoundIdx] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [verdict, setVerdict] = useState<Verdict | null>(null)
  // One step = one cell moved. Both counters only go up until reset/new maze.
  const [stepsTaken, setStepsTaken] = useState(0) // every move, forward or back
  const [stepsBack, setStepsBack] = useState(0) // the moves that went back along your trail
  // Play timer: starts on the first move, stops when you reach the exit.
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const [endedAt, setEndedAt] = useState<number | null>(null)
  // Which request the current maze answers; differs from `requestKey` while a new one loads.
  const [loadedKey, setLoadedKey] = useState('')

  const size = SHAPES[shape].sizes[sizeIdx]
  const requestKey = `${shape}:${size.w}x${size.h}:${seed}:${maxQubits}`
  const loadingMaze = loadedKey !== requestKey

  const clearPlay = (m: MazeData) => {
    setPath([m.start])
    setMarks([])
    setStepsTaken(0)
    setStepsBack(0)
    setStartedAt(null)
    setEndedAt(null)
    setVerdict(null)
    setShowGrover(false)
  }

  // Load a new maze whenever the shape, size, seed or qubit limit changes.
  useEffect(() => {
    let cancelled = false
    fetchMaze({ width: size.w, height: size.h, seed, maxQubits, shape })
      .then((m) => {
        if (cancelled) return
        // remember what was asked for: /api/solve repeats the same search to get the same maze
        setMaze({ ...m, request: { seed, maxQubits } })
        clearPlay(m)
        setSolution(null)
        setError('')
        setLoadedKey(requestKey)
      })
      .catch((e: Error) => {
        if (cancelled) return
        setError(e.message)
        setLoadedKey(requestKey) // stop the spinner; the error is shown instead
      })
    return () => {
      cancelled = true
    }
  }, [shape, size.w, size.h, seed, maxQubits, requestKey])

  const head: Pt | null = path[path.length - 1] ?? null
  const atGoal = !!maze && !!head && samePoint(head, maze.goal)
  const userSet = useMemo(() => new Set(path.map(key)), [path])
  // Every cell reachable in a straight line from where you stand (for clicks, hover and Shift+arrow).
  const runs = useMemo(
    () => (maze && head && !loadingMaze ? straightRuns(maze, head, userSet, maze.goal) : new Map<string, Pt[]>()),
    [maze, head, userSet, loadingMaze],
  )
  const groverPath = useMemo<Pt[]>(
    () => (showGrover && solution ? solution.path : []),
    [showGrover, solution],
  )

  const runGrover = useCallback(async (): Promise<Solution | null> => {
    if (!maze) return null
    if (solution) return solution
    setBusy(true)
    setError('')
    try {
      const s = await fetchSolution({
        width: maze.width,
        height: maze.height,
        ...(maze.request ?? { seed: maze.seed, maxQubits }),
        shape: maze.shape ?? 'rectangle',
      })
      setSolution(s)
      setRoundIdx(Math.max(0, s.rounds.length - 1)) // show the final round by default
      return s
    } catch (e) {
      setError((e as Error).message)
      return null
    } finally {
      setBusy(false)
    }
  }, [maze, maxQubits, solution])

  const solve = async () => {
    const s = await runGrover()
    if (s) setShowGrover(true)
  }

  // Compare your path with Grover's. The arguments let a move check the path it just made.
  const checkPath = async (p: Pt[] = path, taken = stepsTaken, back = stepsBack) => {
    const end = p[p.length - 1]
    if (!maze || !end) return
    const s = await runGrover()
    if (!s) return
    setShowGrover(true)
    if (!samePoint(end, maze.goal)) {
      // No finished path yet: still show Grover's answer.
      setVerdict({
        ok: false,
        text: p.length > 1
          ? `Your path has not reached the exit yet. Grover found the shortest route: ${s.length} steps.`
          : `Grover found the shortest route: ${s.length} steps.`,
      })
      return
    }
    const route = p.length - 1 // length of the route you ended with
    const extra = route - s.length
    const wasted = taken - s.length // every move you made beyond Grover's shortest
    if (extra > 0) {
      setVerdict({ ok: false, text: `You reached the exit in ${route} steps. Grover found ${s.length} steps (${extra} fewer).` })
    } else if (wasted > 0) {
      // Your final route is the shortest one, but moving backward cost extra steps along the way.
      setVerdict({
        ok: true,
        text: `You found the shortest route (${s.length} steps), but it took you ${taken} steps because you moved backward ${back} time${back === 1 ? '' : 's'}. Grover needs only ${s.length}.`,
      })
    } else {
      setVerdict({ ok: true, perfect: true, text: `Perfect! You found the shortest route in ${s.length} steps, same as Grover.` })
    }
  }

  // Walk forward along `run` (one or more cells). Every cell is one step.
  const walk = (run: Pt[]) => {
    if (run.length === 0) return
    setVerdict(null)
    setStepsTaken((n) => n + run.length)
    const next = [...path, ...run]
    setMarks([...marks, path.length])
    setPath(next)
    const now = Date.now()
    if (startedAt === null) setStartedAt(now)
    // Reaching the exit stops the timer and checks the path straight away.
    if (maze && samePoint(run[run.length - 1], maze.goal)) {
      setEndedAt(now)
      if (!busy) void checkPath(next, stepsTaken + run.length, stepsBack)
    }
  }

  // Walk back along the trail to path[idx]. Each cell undone is still a step taken.
  const stepBackTo = (idx: number) => {
    const back = path.length - 1 - idx
    if (back <= 0) return
    setVerdict(null)
    setEndedAt(null)
    setStepsTaken((n) => n + back)
    setStepsBack((n) => n + back)
    setMarks(marks.filter((m) => m <= idx))
    setPath(path.slice(0, idx + 1))
  }

  // Arrow key: one cell. Shift + arrow: as far as the corridor goes in a straight line.
  // Moving onto the cell you just came from steps back; any other cell on your trail is off limits.
  const move = (dir: number, far = false) => {
    if (!maze || loadingMaze || !head) return
    const prev = path[path.length - 2]
    const run = longestRun(runs, head, dir)
    if (run) {
      walk(far ? run : run.slice(0, 1))
    } else if (prev && prev[0] - head[0] === DIRS[dir][0] && prev[1] - head[1] === DIRS[dir][1]) {
      stepBackTo(path.length - 2)
    }
  }

  // Click: a dot on your trail = undo back to it; a dot in a straight open line = jump there.
  const onCellClick = (r: number, c: number) => {
    if (!maze || loadingMaze) return
    const idx = path.findIndex((p) => p[0] === r && p[1] === c)
    if (idx >= 0) {
      stepBackTo(idx)
      return
    }
    const run = runs.get(key([r, c]))
    if (run) walk(run)
  }

  // Undo the last forward move or jump in one go (it still counts as steps walked back).
  const undo = () => {
    if (!maze || loadingMaze) return
    const last = marks[marks.length - 1]
    if (last !== undefined) stepBackTo(last - 1)
    else if (path.length > 1) stepBackTo(path.length - 2)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // an open dialog (the Grover animation) owns the keyboard
      if (busy || document.querySelector('dialog[open]')) return
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'SELECT' || tag === 'INPUT' || tag === 'TEXTAREA') return
      if ((e.key === 'z' || e.key === 'Z') && !e.altKey) {
        e.preventDefault()
        undo()
        return
      }
      const dir = ARROWS[e.key]
      if (dir === undefined) return
      e.preventDefault()
      move(dir, e.shiftKey)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const resetPath = () => {
    if (maze) clearPlay(maze)
  }

  const changeSize = (i: number) => {
    setSizeIdx(i)
    setMaxQubits(SHAPES[shape].sizes[i].q)
  }

  // Each shape has its own sizes, so switching shape also resets size and qubit limit.
  const changeShape = (next: Shape) => {
    const { sizes, defaultSize } = SHAPES[next]
    setShape(next)
    setSizeIdx(defaultSize)
    setMaxQubits(sizes[defaultSize].q)
  }

  const regenerate = () => setSeed(randomSeed())

  return {
    // state
    shape, size, sizeIdx, maxQubits, maze, solution, roundIdx, busy, loadingMaze, error, verdict, path, groverPath,
    runs, atGoal, stepsTaken, stepsBack, startedAt, endedAt, canUndo: path.length > 1,
    canReset: path.length > 1 || stepsTaken > 0 || verdict !== null,
    // actions
    onCellClick, checkPath, solve, undo, resetPath, changeShape, changeSize, setMaxQubits, setRoundIdx, regenerate,
  }
}
