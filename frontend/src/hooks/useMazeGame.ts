import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { fetchMaze, fetchSolution } from '../api/maze'
import { SHAPES } from '../config'
import type { MazeData, Pt, Shape, Solution, Verdict } from '../types'
import { DIRS, key, longestRun, neighbour, randomSeed, samePoint, straightRuns } from '../utils/maze'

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
  const [marks, setMarks] = useState<number[]>([])
  const [solution, setSolution] = useState<Solution | null>(null)
  const [showGrover, setShowGrover] = useState(false)
  const [roundIdx, setRoundIdx] = useState(0)
  const [selectedBits, setSelectedBits] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [verdict, setVerdict] = useState<Verdict | null>(null)
  const [stepsTaken, setStepsTaken] = useState(0)
  const [stepsBack, setStepsBack] = useState(0)
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const [endedAt, setEndedAt] = useState<number | null>(null)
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
    setSelectedBits(null)
  }

  useEffect(() => {
    let cancelled = false
    fetchMaze({ width: size.w, height: size.h, seed, maxQubits, shape })
      .then((m) => {
        if (cancelled) return
        setMaze({ ...m, request: { seed, maxQubits } })
        clearPlay(m)
        setSolution(null)
        setError('')
        setLoadedKey(requestKey)
      })
      .catch((e: Error) => {
        if (cancelled) return
        setError(e.message)
        setLoadedKey(requestKey)
      })
    return () => {
      cancelled = true
    }
  }, [shape, size.w, size.h, seed, maxQubits, requestKey])

  const head: Pt | null = path[path.length - 1] ?? null
  const atGoal = !!maze && !!head && samePoint(head, maze.goal)
  const userSet = useMemo(() => new Set(path.map(key)), [path])
  const runs = useMemo(
    () => (maze && head && !loadingMaze ? straightRuns(maze, head, userSet, maze.goal) : new Map<string, Pt[]>()),
    [maze, head, userSet, loadingMaze],
  )
  const groverPath = useMemo<Pt[]>(
    () => {
      if (!showGrover || !solution) return []
      return solution.routes?.find((r) => r.bits === selectedBits)?.path ?? solution.path
    },
    [showGrover, solution, selectedBits],
  )

  const selectRoute = (bits: string) => {
    setSelectedBits(bits)
    setShowGrover(true)
  }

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
      setRoundIdx(Math.max(0, s.rounds.length - 1))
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

  const checkPath = async (p: Pt[] = path, taken = stepsTaken, back = stepsBack) => {
    const end = p[p.length - 1]
    if (!maze || !end) return
    const s = await runGrover()
    if (!s) return
    setShowGrover(true)
    if (!samePoint(end, maze.goal)) {
      setVerdict({
        ok: false,
        text: p.length > 1
          ? `Your path has not reached the exit yet. Grover found the shortest route: ${s.length} steps.`
          : `Grover found the shortest route: ${s.length} steps.`,
      })
      return
    }
    const route = p.length - 1
    const extra = route - s.length
    const wasted = taken - s.length
    if (extra > 0) {
      setVerdict({ ok: false, text: `You reached the exit in ${route} steps. Grover found ${s.length} steps (${extra} fewer).` })
    } else if (wasted > 0) {
      setVerdict({
        ok: true,
        text: `You found the shortest route (${s.length} steps), but it took you ${taken} steps because you moved backward ${back} time${back === 1 ? '' : 's'}. Grover needs only ${s.length}.`,
      })
    } else {
      setVerdict({ ok: true, perfect: true, text: `Perfect! You found the shortest route in ${s.length} steps, same as Grover.` })
    }
  }

  const walk = (run: Pt[]) => {
    if (run.length === 0) return
    setVerdict(null)
    setStepsTaken((n) => n + run.length)
    const next = [...path, ...run]
    setMarks([...marks, path.length])
    setPath(next)
    const now = Date.now()
    if (startedAt === null) setStartedAt(now)
    if (maze && samePoint(run[run.length - 1], maze.goal)) {
      setEndedAt(now)
      if (!busy) void checkPath(next, stepsTaken + run.length, stepsBack)
    }
  }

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

  const live = useRef<{ path: Pt[]; marks: number[]; taken: number; back: number; base: number } | null>(null)

  const startDrag = () => {
    live.current = { path, marks, taken: stepsTaken, back: stepsBack, base: path.length }
  }

  const dragThrough = (cells: Pt[]) => {
    const prior = live.current
    if (!maze || loadingMaze || !prior || prior.path.length === 0) return
    let p = prior.path
    let taken = prior.taken
    let back = prior.back
    let base = prior.base
    for (const cell of cells) {
      const end = p[p.length - 1]
      if (samePoint(cell, end)) continue
      const idx = p.findIndex((q) => samePoint(q, cell))
      if (idx >= 0) {
        const n = p.length - 1 - idx
        taken += n
        back += n
        p = p.slice(0, idx + 1)
        base = Math.min(base, p.length)
        continue
      }
      if (samePoint(end, maze.goal)) continue
      const step = [0, 1, 2, 3].map((d) => neighbour(maze, end, d)).find((q) => q && samePoint(q, cell))
      const run = step ? [step] : straightRuns(maze, end, new Set(p.map(key)), maze.goal).get(key(cell))
      if (!run) continue
      taken += run.length
      p = [...p, ...run]
    }
    if (p === prior.path) return
    const m = prior.marks.filter((x) => x < Math.min(p.length, base + 1))
    if (p.length > base && m[m.length - 1] !== base) m.push(base)
    live.current = { path: p, marks: m, taken, back, base }
    const now = Date.now()
    const forward = p.length > base
    setVerdict(null)
    setPath(p)
    setMarks(m)
    setStepsTaken(taken)
    setStepsBack(back)
    if (forward && startedAt === null) setStartedAt(now)
    if (samePoint(p[p.length - 1], maze.goal)) {
      if (!samePoint(prior.path[prior.path.length - 1], maze.goal)) {
        setEndedAt(now)
        if (!busy) void checkPath(p, taken, back)
      }
    } else {
      setEndedAt(null)
    }
  }

  const undo = () => {
    if (!maze || loadingMaze) return
    const last = marks[marks.length - 1]
    if (last !== undefined) stepBackTo(last - 1)
    else if (path.length > 1) stepBackTo(path.length - 2)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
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

  const changeShape = (next: Shape) => {
    const { sizes, defaultSize } = SHAPES[next]
    setShape(next)
    setSizeIdx(defaultSize)
    setMaxQubits(sizes[defaultSize].q)
  }

  const regenerate = () => setSeed(randomSeed())

  return {
    shape, size, sizeIdx, maxQubits, maze, solution, roundIdx, selectedBits, busy, loadingMaze, error, verdict, path, groverPath,
    runs, atGoal, stepsTaken, stepsBack, startedAt, endedAt, canUndo: path.length > 1,
    canReset: path.length > 1 || stepsTaken > 0 || verdict !== null,
    onCellClick, startDrag, dragThrough, checkPath, solve, undo, resetPath, changeShape, changeSize, setMaxQubits, setRoundIdx, selectRoute, regenerate,
  }
}
