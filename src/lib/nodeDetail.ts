import { uid } from './id'
import type { MapNode, NodeAttachment, Project } from '../types'

export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024

export function formatBytes(bytes: number): string {
  if (!bytes) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)))
  return `${(bytes / 1024 ** i).toFixed(i === 0 ? 0 : 1)} ${units[i]}`
}

export function isTextLike(att: Pick<NodeAttachment, 'name' | 'type'>): boolean {
  return (
    att.type.startsWith('text/') ||
    /\.(md|markdown|txt)$/i.test(att.name)
  )
}

export function isMarkdownFile(att: Pick<NodeAttachment, 'name' | 'type'>): boolean {
  return att.type === 'text/markdown' || /\.(md|markdown)$/i.test(att.name)
}

export type StoredAttachment = NodeAttachment & { dataUrl: string }

export function fileToAttachment(file: File): Promise<StoredAttachment> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('파일을 읽지 못했습니다'))
    reader.onload = () =>
      resolve({
        id: uid(),
        name: file.name,
        type: file.type || 'application/octet-stream',
        size: file.size,
        dataUrl: reader.result as string,
        addedAt: Date.now(),
      })
    reader.readAsDataURL(file)
  })
}

export function dataUrlToText(dataUrl: string): string {
  const comma = dataUrl.indexOf(',')
  if (comma < 0) return ''
  const meta = dataUrl.slice(0, comma)
  const payload = dataUrl.slice(comma + 1)
  if (!meta.includes(';base64')) {
    try {
      return decodeURIComponent(payload)
    } catch {
      return payload
    }
  }
  try {
    const binary = atob(payload)
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
    return new TextDecoder().decode(bytes)
  } catch {
    return ''
  }
}

function normalizeAttachments(value: unknown): NodeAttachment[] | undefined {
  if (!Array.isArray(value)) return undefined
  const out: NodeAttachment[] = []
  for (const raw of value) {
    if (!raw || typeof raw !== 'object') continue
    const a = raw as Partial<NodeAttachment>
    if (typeof a.name !== 'string') continue
    const dataUrl = typeof a.dataUrl === 'string' && a.dataUrl.startsWith('data:') ? a.dataUrl : undefined
    out.push({
      id: typeof a.id === 'string' && a.id ? a.id : uid(),
      name: a.name,
      type: typeof a.type === 'string' ? a.type : 'application/octet-stream',
      size: typeof a.size === 'number' ? a.size : 0,
      ...(dataUrl ? { dataUrl } : {}),
      addedAt: typeof a.addedAt === 'number' ? a.addedAt : 0,
    })
  }
  return out.length ? out : undefined
}

/** 구버전 노드(detail/attachments 없음)를 현 스키마로 보정한다. */
export function normalizeNode(node: MapNode): MapNode {
  const detailRaw = (node as MapNode).detail
  const detail = typeof detailRaw === 'string' && detailRaw ? detailRaw : undefined
  const attachments = normalizeAttachments((node as MapNode).attachments)
  if (detail === node.detail && attachments === node.attachments) return node
  return { ...node, detail, attachments }
}

export function normalizeProjects(projects: Project[]): Project[] {
  return projects.map((p) => {
    const nodes: Record<string, MapNode> = {}
    let changed = false
    for (const [id, node] of Object.entries(p.nodes ?? {})) {
      const next = normalizeNode(node)
      if (next !== node) changed = true
      nodes[id] = next
    }
    return changed ? { ...p, nodes } : p
  })
}

/**
 * 노드/프로젝트를 복제할 때 첨부 메타데이터를 함께 복제한다.
 * 첨부 내용은 `id` 기준으로 공유하므로 id와 업로드 파일을 중복 생성하지 않는다.
 * (마지막 참조가 사라질 때만 동기화 시 파일이 삭제된다.)
 */
export function copyAttachments(attachments?: NodeAttachment[]): NodeAttachment[] | undefined {
  if (!attachments?.length) return undefined
  return attachments.map((a) => ({ ...a }))
}

export function collectAttachments(projects: Project[]): NodeAttachment[] {
  const seen = new Map<string, NodeAttachment>()
  for (const project of projects) {
    for (const node of Object.values(project.nodes ?? {})) {
      for (const att of node.attachments ?? []) {
        if (!seen.has(att.id)) seen.set(att.id, att)
      }
    }
  }
  return [...seen.values()]
}

/** 메타데이터(JSON)에 저장할 수 있도록 base64 dataUrl을 제거한 프로젝트 복사본을 만든다. */
export function stripAttachmentData(projects: Project[]): Project[] {
  let projectsChanged = false
  const nextProjects = projects.map((project) => {
    let nodesChanged = false
    const nextNodes: Record<string, MapNode> = {}
    for (const [id, node] of Object.entries(project.nodes ?? {})) {
      if (node.attachments?.some((a) => a.dataUrl !== undefined)) {
        nextNodes[id] = {
          ...node,
          attachments: node.attachments.map((a) => {
            const { dataUrl: _dataUrl, ...rest } = a
            return rest
          }),
        }
        nodesChanged = true
      } else {
        nextNodes[id] = node
      }
    }
    if (!nodesChanged) return project
    projectsChanged = true
    return { ...project, nodes: nextNodes }
  })
  return projectsChanged ? nextProjects : projects
}
