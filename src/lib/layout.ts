import { branchColor } from './colors'
import { measureText } from './measure'
import type { LayoutBox, LayoutEdge, LayoutResult, MapNode, Side } from '../types'

export type LayoutFonts = { root: string; node: string }

const NODE_H = 42
const ROOT_H = 54
const V_GAP = 16
const H_GAP = 92
const PAD_X = 18
const ROOT_PAD_X = 26
const MAX_W = 340
const MAX_ROOT_W = 420

let activeFonts: LayoutFonts = {
  root: '600 22px Fraunces, "Noto Serif KR", serif',
  node: '500 14.5px Outfit, "Noto Sans KR", sans-serif',
}

function sizeOf(node: MapNode, isRoot: boolean): { width: number; height: number } {
  const font = isRoot ? activeFonts.root : activeFonts.node
  const pad = isRoot ? ROOT_PAD_X : PAD_X
  const min = isRoot ? 128 : 76
  const max = isRoot ? MAX_ROOT_W : MAX_W
  const text = node.text.trim() || '아이디어'
  // border(양쪽 2px)와 서브픽셀 반올림 여유를 포함해야 실제 렌더링에서 말줄임이 생기지 않는다.
  const chrome = pad * 2 + 4
  const width = Math.ceil(Math.max(min, Math.min(max, measureText(text, font) + chrome)))
  return { width, height: isRoot ? ROOT_H : NODE_H }
}

function subtreeHeight(nodes: Record<string, MapNode>, id: string): number {
  const node = nodes[id]
  const isRoot = node.parentId === null
  const size = sizeOf(node, isRoot)
  if (node.collapsed || node.children.length === 0) return size.height
  const kids = node.children.reduce((sum, cid, i) => {
    return sum + subtreeHeight(nodes, cid) + (i > 0 ? V_GAP : 0)
  }, 0)
  return Math.max(size.height, kids)
}

function edgePath(from: LayoutBox, to: LayoutBox): string {
  const startX = to.side === 'right' ? from.x + from.width : from.x
  const endX = to.side === 'right' ? to.x : to.x + to.width
  const dx = Math.max(Math.abs(endX - startX) * 0.42, 36)
  const c1 = startX + (to.side === 'right' ? dx : -dx)
  const c2 = endX + (to.side === 'right' ? -dx : dx)
  return `M ${startX} ${from.cy} C ${c1} ${from.cy}, ${c2} ${to.cy}, ${endX} ${to.cy}`
}

function place(
  nodes: Record<string, MapNode>,
  id: string,
  anchorX: number,
  cy: number,
  side: Side,
  depth: number,
  color: string,
  boxes: Record<string, LayoutBox>,
  edges: LayoutEdge[],
) {
  const node = nodes[id]
  const isRoot = node.parentId === null
  const size = sizeOf(node, isRoot)
  const x = side === 'right' ? anchorX : anchorX - size.width
  const y = cy - size.height / 2
  const box: LayoutBox = {
    id,
    x,
    y,
    width: size.width,
    height: size.height,
    cx: x + size.width / 2,
    cy,
    side,
    depth,
    color,
  }
  boxes[id] = box

  if (node.collapsed || node.children.length === 0) return

  const total = node.children.reduce((sum, cid, i) => {
    return sum + subtreeHeight(nodes, cid) + (i > 0 ? V_GAP : 0)
  }, 0)
  let cursor = cy - total / 2
  for (const cid of node.children) {
    const h = subtreeHeight(nodes, cid)
    const childCy = cursor + h / 2
    const childAnchor = side === 'right' ? x + size.width + H_GAP : x - H_GAP
    place(nodes, cid, childAnchor, childCy, side, depth + 1, color, boxes, edges)
    edges.push({
      from: id,
      to: cid,
      d: edgePath(box, boxes[cid]),
      color,
    })
    cursor += h + V_GAP
  }
}

export function layoutMap(
  nodes: Record<string, MapNode>,
  rootId: string,
  projectColor: string,
  fonts?: LayoutFonts,
): LayoutResult {
  if (fonts) activeFonts = fonts
  const root = nodes[rootId]
  const boxes: Record<string, LayoutBox> = {}
  const edges: LayoutEdge[] = []
  const size = sizeOf(root, true)
  const rootBox: LayoutBox = {
    id: rootId,
    x: -size.width / 2,
    y: -size.height / 2,
    width: size.width,
    height: size.height,
    cx: 0,
    cy: 0,
    side: 'right',
    depth: 0,
    color: projectColor,
  }
  boxes[rootId] = rootBox

  const left = root.children.filter((id) => nodes[id]?.side === 'left')
  const right = root.children.filter((id) => nodes[id]?.side !== 'left')

  const placeGroup = (ids: string[], side: Side) => {
    if (ids.length === 0) return
    const total = ids.reduce((sum, cid, i) => sum + subtreeHeight(nodes, cid) + (i > 0 ? V_GAP : 0), 0)
    let cursor = -total / 2
    ids.forEach((cid, index) => {
      const h = subtreeHeight(nodes, cid)
      const childCy = cursor + h / 2
      const color = branchColor(projectColor, index + (side === 'left' ? 2 : 0))
      const childAnchor = side === 'right' ? rootBox.x + rootBox.width + H_GAP : rootBox.x - H_GAP
      place(nodes, cid, childAnchor, childCy, side, 1, color, boxes, edges)
      edges.push({
        from: rootId,
        to: cid,
        d: edgePath(rootBox, boxes[cid]),
        color,
      })
      cursor += h + V_GAP
    })
  }

  placeGroup(right, 'right')
  placeGroup(left, 'left')

  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const b of Object.values(boxes)) {
    minX = Math.min(minX, b.x)
    minY = Math.min(minY, b.y)
    maxX = Math.max(maxX, b.x + b.width)
    maxY = Math.max(maxY, b.y + b.height)
  }

  return { boxes, edges, bounds: { minX, minY, maxX, maxY } }
}
