import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { nextProjectColor } from './lib/colors'
import { uid } from './lib/id'
import { cloneSubtree, subtreeIds, toOutline } from './lib/outline'
import { emptyProject, seedProjects } from './lib/seed'
import { normalizeFont, normalizeTheme, type FontId, type ThemeId } from './lib/appearance'
import { normalizeProjects, stripAttachmentData } from './lib/nodeDetail'
import type { MapNode, NodeAttachment, Project, Side, Snapshot } from './types'

type Overlay = 'none' | 'help' | 'command' | 'search' | 'vault' | 'settings'

type State = {
  projects: Project[]
  activeProjectId: string
  selectedId: string | null
  editingId: string | null
  editOrigin: string
  createdWhileEditing: boolean
  pan: { x: number; y: number }
  zoom: number
  theme: ThemeId
  fontId: FontId
  sidebarCollapsed: boolean
  overlay: Overlay
  detailNodeId: string | null
  past: Snapshot[]
  future: Snapshot[]
  fitNonce: number
  hydrated: boolean
}

type Actions = {
  active: () => Project | undefined
  setTheme: (theme: ThemeId) => void
  setFont: (fontId: FontId) => void
  toggleSidebar: () => void
  setOverlay: (overlay: Overlay) => void
  setPanZoom: (pan: { x: number; y: number }, zoom?: number) => void
  requestFit: () => void
  selectProject: (id: string) => void
  createProject: () => void
  renameProject: (id: string, name: string) => void
  deleteProject: (id: string) => void
  duplicateProject: (id: string) => void
  select: (id: string | null) => void
  startEdit: (id: string, options?: { created?: boolean }) => void
  commitEdit: (text: string, id?: string) => void
  cancelEdit: () => void
  addChild: (side?: Side) => void
  addSibling: (before?: boolean) => void
  deleteSelected: () => void
  toggleCollapse: () => void
  moveSelection: (dir: 'up' | 'down' | 'left' | 'right') => void
  reorder: (delta: -1 | 1) => void
  indent: () => void
  outdent: () => void
  flipSide: (side: Side) => void
  duplicateSubtree: () => void
  undo: () => void
  redo: () => void
  copyOutline: () => Promise<void>
  openDetail: (id?: string) => void
  closeDetail: () => void
  renameNode: (id: string, text: string) => void
  setNodeDetail: (id: string, detail: string) => void
  addAttachments: (id: string, attachments: NodeAttachment[]) => void
  removeAttachment: (id: string, attachmentId: string) => void
}

const MAX_HISTORY = 80

function cloneNodes(nodes: Record<string, MapNode>): Record<string, MapNode> {
  const next: Record<string, MapNode> = {}
  for (const [id, node] of Object.entries(nodes)) {
    next[id] = {
      ...node,
      children: [...node.children],
      attachments: node.attachments?.map((a) => ({ ...a })),
    }
  }
  return next
}

function touch(project: Project): Project {
  return { ...project, updatedAt: Date.now() }
}

export const useStore = create<State & Actions>()(
  persist(
    (set, get) => {
      const seeded = seedProjects()
      const snapshot = (): Snapshot | null => {
        const { projects, activeProjectId, selectedId } = get()
        const project = projects.find((p) => p.id === activeProjectId)
        if (!project) return null
        return {
          projectId: project.id,
          nodes: cloneNodes(project.nodes),
          selectedId,
        }
      }

      const pushHistory = () => {
        const snap = snapshot()
        if (!snap) return
        set((s) => ({
          past: [...s.past.slice(-MAX_HISTORY + 1), snap],
          future: [],
        }))
      }

      const patchNode = (id: string, recipe: (node: MapNode) => MapNode) => {
        const { projects, activeProjectId } = get()
        const project = projects.find((p) => p.id === activeProjectId)
        const node = project?.nodes[id]
        if (!project || !node) return
        pushHistory()
        const nextNode = recipe(node)
        const nodes = { ...project.nodes, [id]: nextNode }
        const name = id === project.rootId ? nextNode.text || project.name : project.name
        set({
          projects: projects.map((p) => (p.id === project.id ? touch({ ...p, nodes, name }) : p)),
        })
      }

      const mutate = (recipe: (project: Project, selectedId: string) => Partial<Pick<Project, 'nodes' | 'rootId' | 'name'>> & { selectedId?: string; editingId?: string | null; created?: boolean }) => {
        const { projects, activeProjectId, selectedId } = get()
        if (!selectedId) return
        const project = projects.find((p) => p.id === activeProjectId)
        if (!project) return
        pushHistory()
        const patch = recipe(project, selectedId)
        set({
          projects: projects.map((p) =>
            p.id === project.id
              ? touch({
                  ...p,
                  nodes: patch.nodes ?? p.nodes,
                  rootId: patch.rootId ?? p.rootId,
                  name: patch.name ?? p.name,
                })
              : p,
          ),
          selectedId: patch.selectedId ?? selectedId,
          editingId: patch.editingId === undefined ? get().editingId : patch.editingId,
          editOrigin: patch.created ? '' : get().editOrigin,
          createdWhileEditing: patch.created ?? false,
        })
      }

      return {
        projects: seeded,
        activeProjectId: seeded[0].id,
        selectedId: seeded[0].rootId,
        editingId: null,
        editOrigin: '',
        createdWhileEditing: false,
        pan: { x: 0, y: 0 },
        zoom: 1,
        theme: 'ink',
        fontId: 'lumen',
        sidebarCollapsed: false,
        overlay: 'none',
        detailNodeId: null,
        past: [],
        future: [],
        fitNonce: 1,
        hydrated: false,

        active: () => get().projects.find((p) => p.id === get().activeProjectId),

        setTheme: (theme) => set({ theme }),
        setFont: (fontId) => set({ fontId }),
        toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
        setOverlay: (overlay) => set({ overlay }),
        setPanZoom: (pan, zoom) =>
          set((s) => ({
            pan,
            zoom: zoom === undefined ? s.zoom : Math.min(2.4, Math.max(0.28, zoom)),
          })),
        requestFit: () => set((s) => ({ fitNonce: s.fitNonce + 1 })),

        selectProject: (id) => {
          const project = get().projects.find((p) => p.id === id)
          if (!project) return
          set({
            activeProjectId: id,
            selectedId: project.rootId,
            editingId: null,
            overlay: 'none',
            detailNodeId: null,
            past: [],
            future: [],
            fitNonce: get().fitNonce + 1,
          })
        },

        createProject: () => {
          const { projects } = get()
          const color = nextProjectColor(projects.map((p) => p.color))
          const count = projects.filter((p) => p.name.startsWith('새 프로젝트')).length
          const project = emptyProject(count === 0 ? '새 프로젝트' : `새 프로젝트 ${count + 1}`, color)
          set({
            projects: [project, ...projects],
            activeProjectId: project.id,
            selectedId: project.rootId,
            editingId: project.rootId,
            editOrigin: project.rootId ? project.nodes[project.rootId].text : '',
            createdWhileEditing: false,
            past: [],
            future: [],
            overlay: 'none',
            fitNonce: get().fitNonce + 1,
          })
        },

        renameProject: (id, name) => {
          const trimmed = name.trim()
          if (!trimmed) return
          set((s) => ({
            projects: s.projects.map((p) => {
              if (p.id !== id) return p
              const root = p.nodes[p.rootId]
              const nodes = { ...p.nodes, [p.rootId]: { ...root, text: root.text === p.name ? trimmed : root.text } }
              return touch({ ...p, name: trimmed, nodes })
            }),
          }))
        },

        deleteProject: (id) => {
          const { projects, activeProjectId } = get()
          if (projects.length <= 1) return
          const next = projects.filter((p) => p.id !== id)
          const fallback = activeProjectId === id ? next[0] : projects.find((p) => p.id === activeProjectId) ?? next[0]
          set({
            projects: next,
            activeProjectId: fallback.id,
            selectedId: fallback.rootId,
            editingId: null,
            detailNodeId: null,
            past: [],
            future: [],
            fitNonce: get().fitNonce + 1,
          })
        },

        duplicateProject: (id) => {
          const project = get().projects.find((p) => p.id === id)
          if (!project) return
          const idMap = new Map<string, string>()
          for (const nid of Object.keys(project.nodes)) idMap.set(nid, uid())
          const nodes = cloneSubtree(project.nodes, project.rootId, idMap)
          const copy: Project = {
            ...project,
            id: uid(),
            name: `${project.name} 복사`,
            createdAt: Date.now(),
            updatedAt: Date.now(),
            rootId: idMap.get(project.rootId) as string,
            nodes,
          }
          set((s) => ({
            projects: s.projects.flatMap((p) => (p.id === id ? [p, copy] : [p])),
            activeProjectId: copy.id,
            selectedId: copy.rootId,
            editingId: null,
            past: [],
            future: [],
            fitNonce: s.fitNonce + 1,
          }))
        },

        select: (id) => set({ selectedId: id, editingId: null }),

        startEdit: (id, options) => {
          const project = get().active()
          if (!project?.nodes[id]) return
          set({
            selectedId: id,
            editingId: id,
            editOrigin: project.nodes[id].text,
            createdWhileEditing: options?.created ?? false,
          })
        },

        commitEdit: (text, id) => {
          const { editingId, projects, activeProjectId, createdWhileEditing, selectedId } = get()
          if (!editingId || (id && id !== editingId)) return
          const project = projects.find((p) => p.id === activeProjectId)
          if (!project) return
          const trimmed = text.replace(/\s+/g, ' ').trim()
          const node = project.nodes[editingId]
          if (!node) return

          if (!trimmed && createdWhileEditing && node.children.length === 0 && node.parentId) {
            const parent = project.nodes[node.parentId]
            const nodes = cloneNodes(project.nodes)
            nodes[parent.id] = { ...parent, children: parent.children.filter((c) => c !== node.id) }
            delete nodes[node.id]
            set({
              projects: projects.map((p) => (p.id === project.id ? touch({ ...p, nodes }) : p)),
              selectedId: parent.id,
              editingId: null,
              createdWhileEditing: false,
            })
            return
          }

          const nextText = trimmed || node.text || '생각'
          if (nextText !== node.text) pushHistory()
          const nodes = cloneNodes(project.nodes)
          nodes[editingId] = { ...node, text: nextText }
          const name = editingId === project.rootId ? nextText : project.name
          set({
            projects: projects.map((p) => (p.id === project.id ? touch({ ...p, nodes, name }) : p)),
            editingId: null,
            createdWhileEditing: false,
            selectedId: selectedId,
          })
        },

        cancelEdit: () => {
          const { editingId, createdWhileEditing, editOrigin, projects, activeProjectId } = get()
          if (!editingId) return
          const project = projects.find((p) => p.id === activeProjectId)
          if (!project) return
          const node = project.nodes[editingId]
          if (createdWhileEditing && node?.parentId && node.children.length === 0) {
            const parent = project.nodes[node.parentId]
            const nodes = cloneNodes(project.nodes)
            nodes[parent.id] = { ...parent, children: parent.children.filter((c) => c !== node.id) }
            delete nodes[node.id]
            set({
              projects: projects.map((p) => (p.id === project.id ? touch({ ...p, nodes }) : p)),
              selectedId: parent.id,
              editingId: null,
              createdWhileEditing: false,
            })
            return
          }
          if (node) {
            const nodes = cloneNodes(project.nodes)
            nodes[editingId] = { ...node, text: editOrigin }
            set({
              projects: projects.map((p) => (p.id === project.id ? { ...p, nodes } : p)),
              editingId: null,
              createdWhileEditing: false,
            })
            return
          }
          set({ editingId: null, createdWhileEditing: false })
        },

        addChild: (side) => {
          mutate((project, selectedId) => {
            const parent = project.nodes[selectedId]
            const nodes = cloneNodes(project.nodes)
            const childSide: Side = parent.parentId === null ? (side ?? 'right') : parent.side
            const child: MapNode = {
              id: uid(),
              text: '',
              parentId: parent.id,
              children: [],
              collapsed: false,
              side: childSide,
            }
            nodes[child.id] = child
            nodes[parent.id] = {
              ...parent,
              collapsed: false,
              children: [...parent.children, child.id],
            }
            return { nodes, selectedId: child.id, editingId: child.id, created: true }
          })
        },

        addSibling: (before = false) => {
          mutate((project, selectedId) => {
            const node = project.nodes[selectedId]
            if (!node.parentId) {
              const lefts = node.children.filter((c) => project.nodes[c].side === 'left').length
              const rights = node.children.length - lefts
              const child: MapNode = {
                id: uid(),
                text: '',
                parentId: node.id,
                children: [],
                collapsed: false,
                side: lefts < rights ? 'left' : 'right',
              }
              const nodes = cloneNodes(project.nodes)
              nodes[child.id] = child
              nodes[node.id] = { ...node, collapsed: false, children: [...node.children, child.id] }
              return { nodes, selectedId: child.id, editingId: child.id, created: true }
            }
            const parent = project.nodes[node.parentId]
            const sibling: MapNode = {
              id: uid(),
              text: '',
              parentId: parent.id,
              children: [],
              collapsed: false,
              side: node.side,
            }
            const nodes = cloneNodes(project.nodes)
            const idx = parent.children.indexOf(node.id)
            const children = [...parent.children]
            children.splice(before ? idx : idx + 1, 0, sibling.id)
            nodes[sibling.id] = sibling
            nodes[parent.id] = { ...parent, children }
            return { nodes, selectedId: sibling.id, editingId: sibling.id, created: true }
          })
        },

        deleteSelected: () => {
          mutate((project, selectedId) => {
            const node = project.nodes[selectedId]
            if (!node.parentId) return {}
            const ids = new Set(subtreeIds(project.nodes, node.id))
            const parent = project.nodes[node.parentId]
            const idx = parent.children.indexOf(node.id)
            const nodes = cloneNodes(project.nodes)
            nodes[parent.id] = { ...parent, children: parent.children.filter((c) => c !== node.id) }
            for (const id of ids) delete nodes[id]
            const fallback = parent.children[idx - 1] ?? parent.children[idx + 1] ?? parent.id
            return { nodes, selectedId: fallback, editingId: null }
          })
        },

        toggleCollapse: () => {
          const { projects, activeProjectId, selectedId } = get()
          const project = projects.find((p) => p.id === activeProjectId)
          if (!project || !selectedId) return
          const node = project.nodes[selectedId]
          if (!node || node.children.length === 0) return
          const nodes = cloneNodes(project.nodes)
          nodes[node.id] = { ...node, collapsed: !node.collapsed }
          set({
            projects: projects.map((p) => (p.id === project.id ? touch({ ...p, nodes }) : p)),
          })
        },

        moveSelection: (dir) => {
          const project = get().active()
          const selectedId = get().selectedId
          if (!project || !selectedId) return
          const node = project.nodes[selectedId]
          if (!node) return
          const parent = node.parentId ? project.nodes[node.parentId] : null
          const inward = node.side === 'left' ? 'right' : 'left'
          const outward = node.side

          if (dir === 'left' || dir === 'right') {
            if (!parent) {
              const side: Side = dir === 'left' ? 'left' : 'right'
              const kids = node.children.filter((c) => project.nodes[c].side === side)
              if (kids[0]) set({ selectedId: kids[0] })
              return
            }
            if (dir === inward) {
              set({ selectedId: parent.id })
              return
            }
            if (dir === outward && !node.collapsed && node.children[0]) {
              set({ selectedId: node.children[0] })
            }
            return
          }

          if (!parent) {
            const side: Side = dir === 'up' ? 'left' : 'right'
            const kids = node.children.filter((c) => project.nodes[c].side === side)
            const pick = dir === 'up' ? kids[kids.length - 1] : kids[0]
            if (pick) set({ selectedId: pick })
            return
          }
          const idx = parent.children.filter((c) => project.nodes[c].side === node.side).indexOf(node.id)
          const siblings = parent.children.filter((c) => project.nodes[c].side === node.side)
          if (dir === 'up') {
            set({ selectedId: siblings[idx - 1] ?? parent.id })
          } else {
            set({ selectedId: siblings[idx + 1] ?? (node.children[0] && !node.collapsed ? node.children[0] : node.id) })
          }
        },

        reorder: (delta) => {
          mutate((project, selectedId) => {
            const node = project.nodes[selectedId]
            if (!node.parentId) return {}
            const parent = project.nodes[node.parentId]
            const idx = parent.children.indexOf(node.id)
            const next = idx + delta
            if (next < 0 || next >= parent.children.length) return {}
            const children = [...parent.children]
            children.splice(idx, 1)
            children.splice(next, 0, node.id)
            const nodes = cloneNodes(project.nodes)
            nodes[parent.id] = { ...parent, children }
            return { nodes }
          })
        },

        indent: () => {
          mutate((project, selectedId) => {
            const node = project.nodes[selectedId]
            if (!node.parentId) return {}
            const parent = project.nodes[node.parentId]
            const idx = parent.children.indexOf(node.id)
            if (idx <= 0) return {}
            const prevId = parent.children[idx - 1]
            const prev = project.nodes[prevId]
            const nodes = cloneNodes(project.nodes)
            nodes[parent.id] = { ...parent, children: parent.children.filter((c) => c !== node.id) }
            nodes[prevId] = { ...prev, collapsed: false, children: [...prev.children, node.id] }
            nodes[node.id] = { ...node, parentId: prevId, side: prev.side }
            return { nodes }
          })
        },

        outdent: () => {
          mutate((project, selectedId) => {
            const node = project.nodes[selectedId]
            if (!node.parentId) return {}
            const parent = project.nodes[node.parentId]
            if (!parent.parentId) return {}
            const grand = project.nodes[parent.parentId]
            const nodes = cloneNodes(project.nodes)
            nodes[parent.id] = { ...parent, children: parent.children.filter((c) => c !== node.id) }
            const insertAt = grand.children.indexOf(parent.id) + 1
            const children = [...grand.children]
            children.splice(insertAt, 0, node.id)
            nodes[grand.id] = { ...grand, children }
            nodes[node.id] = { ...node, parentId: grand.id, side: parent.side }
            return { nodes }
          })
        },

        flipSide: (side) => {
          mutate((project, selectedId) => {
            const node = project.nodes[selectedId]
            if (!node.parentId) return {}
            const ids = subtreeIds(project.nodes, node.id)
            const nodes = cloneNodes(project.nodes)
            for (const id of ids) nodes[id] = { ...nodes[id], side }
            return { nodes }
          })
        },

        duplicateSubtree: () => {
          mutate((project, selectedId) => {
            const node = project.nodes[selectedId]
            if (!node.parentId) return {}
            const ids = subtreeIds(project.nodes, node.id)
            const idMap = new Map<string, string>()
            for (const id of ids) idMap.set(id, uid())
            const cloned = cloneSubtree(project.nodes, node.id, idMap)
            const nodes = { ...cloneNodes(project.nodes), ...cloned }
            const parent = project.nodes[node.parentId]
            const idx = parent.children.indexOf(node.id)
            const children = [...parent.children]
            const newId = idMap.get(node.id) as string
            children.splice(idx + 1, 0, newId)
            nodes[parent.id] = { ...parent, children }
            nodes[newId] = { ...nodes[newId], parentId: parent.id }
            return { nodes, selectedId: newId, editingId: null }
          })
        },

        undo: () => {
          const { past, future, projects, activeProjectId, selectedId } = get()
          const snap = past[past.length - 1]
          if (!snap) return
          const project = projects.find((p) => p.id === activeProjectId)
          if (!project || project.id !== snap.projectId) return
          const current: Snapshot = {
            projectId: project.id,
            nodes: cloneNodes(project.nodes),
            selectedId,
          }
          set({
            past: past.slice(0, -1),
            future: [current, ...future].slice(0, MAX_HISTORY),
            projects: projects.map((p) => (p.id === project.id ? touch({ ...p, nodes: snap.nodes }) : p)),
            selectedId: snap.selectedId,
            editingId: null,
          })
        },

        redo: () => {
          const { past, future, projects, activeProjectId, selectedId } = get()
          const snap = future[0]
          if (!snap) return
          const project = projects.find((p) => p.id === activeProjectId)
          if (!project || project.id !== snap.projectId) return
          const current: Snapshot = {
            projectId: project.id,
            nodes: cloneNodes(project.nodes),
            selectedId,
          }
          set({
            future: future.slice(1),
            past: [...past, current].slice(-MAX_HISTORY),
            projects: projects.map((p) => (p.id === project.id ? touch({ ...p, nodes: snap.nodes }) : p)),
            selectedId: snap.selectedId,
            editingId: null,
          })
        },

        copyOutline: async () => {
          const project = get().active()
          const id = get().selectedId
          if (!project || !id) return
          const text = toOutline(project.nodes, id)
          await navigator.clipboard.writeText(text)
        },

        openDetail: (id) => {
          const project = get().active()
          const target = id ?? get().selectedId
          if (!project || !target || !project.nodes[target]) return
          set({ detailNodeId: target, selectedId: target, editingId: null })
        },

        closeDetail: () => set({ detailNodeId: null }),

        renameNode: (id, text) => {
          const trimmed = text.replace(/\s+/g, ' ').trim()
          if (!trimmed) return
          const project = get().active()
          if (!project?.nodes[id] || project.nodes[id].text === trimmed) return
          patchNode(id, (node) => ({ ...node, text: trimmed }))
        },

        setNodeDetail: (id, detail) => {
          const project = get().active()
          if (!project?.nodes[id]) return
          if ((project.nodes[id].detail ?? '') === detail) return
          patchNode(id, (node) => ({ ...node, detail: detail || undefined }))
        },

        addAttachments: (id, attachments) => {
          if (!attachments.length) return
          patchNode(id, (node) => ({
            ...node,
            attachments: [...(node.attachments ?? []), ...attachments],
          }))
        },

        removeAttachment: (id, attachmentId) => {
          patchNode(id, (node) => {
            const next = (node.attachments ?? []).filter((a) => a.id !== attachmentId)
            return { ...node, attachments: next.length ? next : undefined }
          })
        },
      }
    },
    {
      name: 'lumen-mindmap',
      partialize: (s) => ({
        // localStorage 에는 첨부 본문(base64)을 저장하지 않는다 — IndexedDB 캐시/GitHub 별도 파일 사용
        projects: stripAttachmentData(s.projects),
        activeProjectId: s.activeProjectId,
        theme: s.theme,
        fontId: s.fontId,
        sidebarCollapsed: s.sidebarCollapsed,
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return
        state.projects = normalizeProjects(state.projects ?? [])
        if (!state.projects.length) {
          const seeded = seedProjects()
          state.projects = seeded
          state.activeProjectId = seeded[0].id
        }
        const active = state.projects.find((p) => p.id === state.activeProjectId) ?? state.projects[0]
        state.activeProjectId = active.id
        state.selectedId = active.rootId
        state.theme = normalizeTheme(state.theme)
        state.fontId = normalizeFont(state.fontId)
        state.hydrated = true
        state.fitNonce += 1
      },
    },
  ),
)
