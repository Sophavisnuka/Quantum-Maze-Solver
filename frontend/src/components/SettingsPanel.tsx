import { QUBIT_CAPS, SHAPES, type SizeOption } from '../config'
import type { Shape } from '../types'
import type { ReactNode } from 'react'
import { HelpButton, Icon, type IconName } from './ui'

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

interface FieldProps {
  id: string
  label: string
  icon: IconName
  help: ReactNode
  children: ReactNode
}

// A <div>, not a <label>: a label wrapping the help button would tie its clicks to the select.
function Field({ id, label, icon, help, children }: FieldProps) {
  return (
    <div className="field">
      <span className="field-label">
        <label htmlFor={id}><Icon name={icon} size={14} />{label}</label>
        <HelpButton title={label}>{help}</HelpButton>
      </span>
      {children}
    </div>
  )
}

export default function SettingsPanel({ shape, size, sizeIdx, maxQubits, busy, loading, onShapeChange, onSizeChange, onQubitsChange, onRegenerate }: Props) {
  const locked = busy || loading
  return (
    <div className="fields">
      <Field id="maze-shape" label="Maze shape" icon="shape" help={<>
        <p>The outline of the maze: <b>rectangle</b>, <b>star</b>, <b>circle</b> or <b>butterfly</b>.</p>
        <p>Each shape lays out its corridors differently, which changes how many junctions lie on the way
          to the goal. The quantum solver works the same way on every shape.</p>
      </>}>
        <select id="maze-shape" value={shape} disabled={locked} onChange={(e) => onShapeChange(e.target.value as Shape)}>
          {Object.entries(SHAPES).map(([id, s]) => (
            <option key={id} value={id}>{s.label}</option>
          ))}
        </select>
      </Field>
      <Field id="maze-size" label="Maze size" icon="grid" help={<>
        <p>How many cells wide and tall the maze is, for example <b>12 × 8</b> is 12 cells wide and 8 cells tall.</p>
        <p>Bigger mazes have longer corridors and more junctions, so they need more qubits to solve.
          That is why some large sizes only offer the higher qubit limits.</p>
      </>}>
        <select id="maze-size" value={sizeIdx} disabled={locked} onChange={(e) => onSizeChange(Number(e.target.value))}>
          {SHAPES[shape].sizes.map((s, i) => (
            <option key={s.label} value={i}>{s.label}</option>
          ))}
        </select>
      </Field>
      <Field id="qubit-limit" label="Qubit limit" icon="cpu" help={<>
        <p>The most qubits the quantum solver can use. Each qubit stores one left-or-right choice at a junction,
          so <b>{maxQubits} qubits</b> can search <b>{(2 ** maxQubits).toLocaleString()}</b> possible paths at once.</p>
        <p>A higher limit gives a longer maze but takes longer to solve.</p>
      </>}>
        <select id="qubit-limit" value={maxQubits} disabled={locked} onChange={(e) => onQubitsChange(Number(e.target.value))}>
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
