import type { FontId, ThemeId } from './lib/appearance'

export type Side = 'left' | 'right'
export type Theme = ThemeId
export type Font = FontId

export type NodeAttachment = {
  id: string
  name: string
  type: string
  size: number
  /**
   * data: URL (base64). 런타임/IndexedDB 캐시에만 보관하는 임시 필드.
   * GitHub Gist 메타데이터(JSON)와 localStorage에는 저장하지 않는다.
   * GitHub에는 `att_<id>` 파일로 별도 업로드된다.
   */
  dataUrl?: string
  addedAt: number
}

export type MapNode = {
  id: string
  text: string
  parentId: string | null
  children: string[]
  collapsed: boolean
  side: Side
  /** 상세 메모 (Markdown 원문). 비어 있으면 없음. */
  detail?: string
  /** 첨부 파일. */
  attachments?: NodeAttachment[]
}

export function hasNodeDetail(node: MapNode): boolean {
  return Boolean(node.detail?.trim() || node.attachments?.length)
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
