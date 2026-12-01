import type { Shape } from './types'

export interface SizeOption {
  label: string
  w: number
  h: number
  /** Default qubit limit for this size. */
  q: number
  /** Smallest qubit limit that can still encode this maze. */
  minQ?: number
}

const RECTANGLE_SIZES: SizeOption[] = [
  { label: 'Small 12 × 8', w: 12, h: 8, q: 10 },
  { label: 'Medium 16 × 10', w: 16, h: 10, q: 12 },
  { label: 'Large 20 × 13', w: 20, h: 13, q: 14, minQ: 10 },
  { label: 'Extra large 24 × 16', w: 24, h: 16, q: 14, minQ: 14 },
  { label: 'Giant 30 × 20 (slow)', w: 30, h: 20, q: 16, minQ: 16 },
]

const STAR_SIZES: SizeOption[] = [
  { label: 'Small 13 × 13', w: 13, h: 13, q: 10 },
  { label: 'Medium 17 × 17', w: 17, h: 17, q: 12, minQ: 12 },
  { label: 'Large 21 × 21', w: 21, h: 21, q: 14, minQ: 14 },
  { label: 'Extra large 25 × 25 (slow)', w: 25, h: 25, q: 16, minQ: 16 },
]

const CIRCLE_SIZES: SizeOption[] = [
  { label: 'Small 13 × 13', w: 13, h: 13, q: 10 },
  { label: 'Medium 17 × 17', w: 17, h: 17, q: 12, minQ: 10 },
  { label: 'Large 21 × 21', w: 21, h: 21, q: 14, minQ: 12 },
  { label: 'Extra large 25 × 25 (slow)', w: 25, h: 25, q: 16, minQ: 14 },
]

const BUTTERFLY_SIZES: SizeOption[] = [
  { label: 'Small 13 × 11', w: 13, h: 11, q: 12 },
  { label: 'Medium 17 × 14', w: 17, h: 14, q: 14, minQ: 10 },
  { label: 'Large 21 × 17 (slow)', w: 21, h: 17, q: 16, minQ: 12 },
]

export const SHAPES: Record<Shape, { label: string; sizes: SizeOption[]; defaultSize: number }> = {
  rectangle: { label: 'Rectangle', sizes: RECTANGLE_SIZES, defaultSize: 0 },
  star: { label: 'Star', sizes: STAR_SIZES, defaultSize: 1 },
  circle: { label: 'Circle', sizes: CIRCLE_SIZES, defaultSize: 1 },
  butterfly: { label: 'Butterfly', sizes: BUTTERFLY_SIZES, defaultSize: 1 },
}

export const QUBIT_CAPS = [8, 10, 12, 14, 16]
