interface Props {
  stepsTaken: number
  stepsBack: number
  shortest: number | null // Grover's shortest route, once solved
}

export default function StepsPanel({ stepsTaken, stepsBack, shortest }: Props) {
  return (
    <div className="stats" aria-label="Steps">
      <div className="stat accent"><b>{stepsTaken}</b><span>Steps taken</span></div>
      <div className="stat"><b>{stepsBack}</b><span>Backward</span></div>
      <div className={`stat${shortest !== null ? ' grover' : ''}`}><b>{shortest ?? '–'}</b><span>Grover shortest</span></div>
    </div>
  )
}
