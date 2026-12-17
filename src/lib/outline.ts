import { copyAttachments } from './nodeDetail'
import type { MapNode } from '../types'

export function subtreeIds(nodes: Record<string, MapNode>, id: string): string[] {
  const node = nodes[id]
  if (!node) return []
  return [id, ...node.children.flatMap((c) => subtreeIds(nodes, c))]
}

export function cloneSubtree(
  nodes: Record<string, MapNode>,
  id: string,
  newIds: Map<string, string>,
): Record<string, MapNode> {
  const result: Record<string, MapNode> = {}
  const walk = (current: string) => {
    const node = nodes[current]
    const nextId = newIds.get(current)
    if (!node || !nextId) return
    result[nextId] = {
      ...node,
      attachments: copyAttachments(node.attachments),
      id: nextId,
      parentId: node.parentId ? (newIds.get(node.parentId) ?? node.parentId) : null,
      children: node.children.map((c) => {
        walk(c)
        return newIds.get(c) as string
      }),
    }
  }
  walk(id)
  return result
}

export function toOutline(nodes: Record<string, MapNode>, id: string, depth = 0): string {
  const node = nodes[id]
  if (!node) return ''
  const line = `${'  '.repeat(depth)}${node.text || '…'}`
  const kids = node.children.map((c) => toOutline(nodes, c, depth + 1)).filter(Boolean)
  return [line, ...kids].join('\n')
}

export function countNodes(nodes: Record<string, MapNode>): number {
  return Object.keys(nodes).length
}
