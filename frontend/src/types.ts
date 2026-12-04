import type { Bar } from './components/Charts'

export type Pt = [number, number]

export type Shape = 'rectangle' | 'star' | 'circle' | 'butterfly'

export interface MazeData {
  width: number
  height: number
  /** Missing when the backend is older than the frontend (it then sends a rectangle). */
  shape?: Shape
  seed: number
  /** Added by the frontend: the seed and qubit limit this maze was requested with. */
  request?: { seed: number; maxQubits: number }
  /**
   * cells[r][c]: open sides as bits N=1, E=2, S=4, W=8 (a missing bit is a wall).
   * 0 means the cell is outside the maze's shape.
   */
  cells: number[][]
  start: Pt // [row, col]
  goal: Pt // [row, col]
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
  /** Missing when the backend is older than the frontend. */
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
  /** Shortest route with no backward steps. */
  perfect?: boolean
}
