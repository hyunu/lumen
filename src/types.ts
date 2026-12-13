import type { FontId, ThemeId } from './lib/appearance'

export type Side = 'left' | 'right'
export type Theme = ThemeId
export type Font = FontId

export type MapNode = {
  id: string
  text: string
  parentId: string | null
  children: string[]
  collapsed: boolean
  side: Side
}

export type Project = {
  id: string
  name: string
  color: string
  createdAt: number
  updatedAt: number
  rootId: string
  nodes: Record<string, MapNode>
}

export type Snapshot = {
  projectId: string
  nodes: Record<string, MapNode>
  selectedId: string | null
}

export type LayoutBox = {
  id: string
  x: number
  y: number
  width: number
  height: number
  cx: number
  cy: number
  side: Side
  depth: number
  color: string
}

export type LayoutEdge = {
  from: string
  to: string
  d: string
  color: string
}

export type LayoutResult = {
  boxes: Record<string, LayoutBox>
  edges: LayoutEdge[]
  bounds: { minX: number; minY: number; maxX: number; maxY: number }
}
