import { QUBIT_CAPS, SHAPES, type SizeOption } from '../config'
import type { Shape } from '../types'

interface Props {
  shape: Shape
  size: SizeOption
  sizeIdx: number
  maxQubits: number
  busy: boolean
  loading: boolean
  onShapeChange: (shape: Shape) => void
  onSizeChange: (i: number) => void
  onQubitsChange: (q: number) => void
  onRegenerate: () => void
}

export default function SettingsPanel({ shape, size, sizeIdx, maxQubits, busy, loading, onShapeChange, onSizeChange, onQubitsChange, onRegenerate }: Props) {
  const locked = busy || loading
  return (
    <div className="panel side-panel">
      <h2>Settings</h2>
      <div className="controls">
        <label>
          Maze shape
          <select value={shape} disabled={locked} onChange={(e) => onShapeChange(e.target.value as Shape)}>
            {Object.entries(SHAPES).map(([id, s]) => (
              <option key={id} value={id}>{s.label}</option>
            ))}
          </select>
        </label>
        <label>
          Maze size
          <select value={sizeIdx} disabled={locked} onChange={(e) => onSizeChange(Number(e.target.value))}>
            {SHAPES[shape].sizes.map((s, i) => (
              <option key={s.label} value={i}>{s.label}</option>
            ))}
          </select>
        </label>
        <label>
          Qubit limit
          <select value={maxQubits} disabled={locked} onChange={(e) => onQubitsChange(Number(e.target.value))}>
            {QUBIT_CAPS.filter((q) => q >= (size.minQ ?? 0)).map((q) => (
              <option key={q} value={q}>{q}{q > 14 ? ' (slow)' : ''}</option>
            ))}
          </select>
        </label>
        <button onClick={onRegenerate} disabled={locked}>{loading ? 'Generating…' : 'Regenerate maze'}</button>
      </div>
    </div>
  )
}
