import { useEffect, useState } from 'react'

interface Props {
  stepsTaken: number
  stepsBack: number
  shortest: number | null // Grover's shortest route, once solved
  startedAt: number | null
  endedAt: number | null
}

const clock = (ms: number) => {
  const s = Math.floor(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export default function StepsPanel({ stepsTaken, stepsBack, shortest, startedAt, endedAt }: Props) {
  const [now, setNow] = useState(() => Date.now())
  const running = startedAt !== null && endedAt === null
  useEffect(() => {
    if (!running) return
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [running])
  const elapsed = startedAt === null ? 0 : (endedAt ?? Math.max(now, startedAt)) - startedAt

  return (
    <div className="stats" aria-label="Steps">
      <div className="stat accent"><b>{stepsTaken}</b><span>Steps taken</span></div>
      <div className="stat"><b>{stepsBack}</b><span>Backward</span></div>
      <div className={`stat${running ? ' running' : ''}`}><b>{clock(elapsed)}</b><span>Time</span></div>
      <div className={`stat${shortest !== null ? ' grover' : ''}`}><b>{shortest ?? '–'}</b><span>Grover shortest</span></div>
    </div>
  )
}
