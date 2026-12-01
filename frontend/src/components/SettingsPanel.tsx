import { QUBIT_CAPS, SHAPES, type SizeOption } from '../config'
import type { Shape } from '../types'
import type { ReactNode } from 'react'
import { Icon, type IconName } from './ui'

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

function Field({ label, icon, children }: { label: string; icon: IconName; children: ReactNode }) {
  return (
    <label className="field">
      <span className="field-label"><Icon name={icon} size={14} />{label}</span>
      {children}
    </label>
  )
}

export default function SettingsPanel({ shape, size, sizeIdx, maxQubits, busy, loading, onShapeChange, onSizeChange, onQubitsChange, onRegenerate }: Props) {
  const locked = busy || loading
  return (
    <div className="fields">
      <Field label="Maze shape" icon="shape">
        <select value={shape} disabled={locked} onChange={(e) => onShapeChange(e.target.value as Shape)}>
          {Object.entries(SHAPES).map(([id, s]) => (
            <option key={id} value={id}>{s.label}</option>
          ))}
        </select>
      </Field>
      <Field label="Maze size" icon="grid">
        <select value={sizeIdx} disabled={locked} onChange={(e) => onSizeChange(Number(e.target.value))}>
          {SHAPES[shape].sizes.map((s, i) => (
            <option key={s.label} value={i}>{s.label}</option>
          ))}
        </select>
      </Field>
      <Field label="Qubit limit" icon="cpu">
        <select value={maxQubits} disabled={locked} onChange={(e) => onQubitsChange(Number(e.target.value))}>
          {QUBIT_CAPS.filter((q) => q >= (size.minQ ?? 0)).map((q) => (
            <option key={q} value={q}>{q}</option>
          ))}
        </select>
      </Field>
      <button className="btn outline" onClick={onRegenerate} disabled={locked}>
        {loading ? <><span className="spinner small" />Generating…</> : <><Icon name="refresh" />Generate maze</>}
      </button>
    </div>
  )
}
