import type { Bar } from './components/Charts'

export type Pt = [number, number]

export type Shape = 'rectangle' | 'star' | 'circle' | 'butterfly'

export interface MazeData {
  width: number
  height: number
  shape?: Shape
  seed: number
  request?: { seed: number; maxQubits: number }
  cells: number[][]
  start: Pt
  goal: Pt
  qubits: number
  decision_nodes: number
}

export interface Round {
  round: number
  threshold: number | null
  marked: number
  iterations: number
  theory_p?: number
  p_marked: number
  found_length: number | null
  found_bits?: string
  time_ms?: number
  shots?: number
  distinct_outcomes?: number
  top?: Bar[]
  curve?: number[]
}

export interface Route {
  bits: string
  length: number
  path: Pt[]
}

export interface Solution {
  qubits: number
  search_space: number
  valid_routes: number
  engine?: 'qiskit' | 'numpy'
  routes?: Route[]
  rounds: Round[]
  length: number
  bitstring: string
  path: Pt[]
  verified: boolean
  classical_length: number
  elapsed_ms?: number
}

export interface Verdict {
  ok: boolean
  text: string
  perfect?: boolean
}
