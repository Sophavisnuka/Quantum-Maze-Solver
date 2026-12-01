import type { MazeData, Shape, Solution } from '../types'
import { apiGet } from './client'

interface MazeParams {
  width: number
  height: number
  seed: number
  maxQubits: number
  shape: Shape
}

const query = ({ width, height, seed, maxQubits, shape }: MazeParams) =>
  `width=${width}&height=${height}&seed=${seed}&max_qubits=${maxQubits}&shape=${shape}`

export const fetchMaze = (p: MazeParams) => apiGet<MazeData>(`/api/maze?${query(p)}`)

export const fetchSolution = (p: MazeParams) => apiGet<Solution>(`/api/solve?${query(p)}`)
