import { uid } from './id'
import type { MapNode, Project, Side } from '../types'

type Draft = {
  text: string
  side?: Side
  children?: Draft[]
  detail?: string
}

function build(draft: Draft, parentId: string | null, inherited: Side): { rootId: string; nodes: Record<string, MapNode> } {
  const id = uid()
  const side = parentId === null ? 'right' : (draft.side ?? inherited)
  const childBuilds = (draft.children ?? []).map((c) => build(c, id, side))
  const node: MapNode = {
    id,
    text: draft.text,
    parentId,
    children: childBuilds.map((c) => c.rootId),
    collapsed: false,
    side,
    detail: draft.detail,
  }
  const nodes: Record<string, MapNode> = { [id]: node }
  for (const c of childBuilds) Object.assign(nodes, c.nodes)
  return { rootId: id, nodes }
}

function project(name: string, color: string, createdAt: number, tree: Draft): Project {
  const { rootId, nodes } = build(tree, null, 'right')
  return {
    id: uid(),
    name,
    color,
    createdAt,
    updatedAt: createdAt + 36e5,
    rootId,
    nodes,
  }
}

export function seedProjects(): Project[] {
  const now = Date.now()
  return [
    project('오로라 런칭', '#e2b15a', now - 86400000 * 2, {
      text: '오로라 런칭',
      children: [
        {
          text: '비전',
          side: 'left',
          children: [
            { text: '생각을 막힘없이 펼치다' },
            { text: '키보드만으로 완성되는 흐름' },
            { text: '오래 보고 싶은 화면' },
          ],
        },
        {
          text: '사용자',
          side: 'left',
          children: [
            { text: '기획자와 작가' },
            { text: '연구 노트' },
            { text: '팀 브레인스토밍' },
          ],
        },
        {
          text: '핵심 경험',
          side: 'right',
          children: [
            {
              text: '빠른 전개',
              detail: [
                '# 빠른 전개',
                '',
                '노드를 선택하고 **⌘ Enter**를 누르면 상세 페이지가 열립니다.',
                '',
                '- Markdown으로 메모를 쓰고 오른쪽에서 바로 렌더링 확인',
                '- 파일을 끌어다 놓으면 이 노드에 첨부됨',
                '',
                '> 상세 버튼(모서리 배지)은 내용이 있을 때 노드에도 표시됩니다.',
                '',
                '```',
                'Tab  자식 노드',
                'Enter 형제 노드',
                '```',
              ].join('\n'),
              children: [{ text: 'Tab 자식' }, { text: 'Enter 형제' }, { text: '화살표로 이동' }],
            },
            {
              text: '프로젝트 단위',
              children: [{ text: '색과 맥락을 분리' }, { text: '한 화면에서 전환' }],
            },
            {
              text: '절제된 미감',
              children: [{ text: '따뜻한 암부' }, { text: '부드러운 곡선' }],
            },
          ],
        },
        {
          text: '출시',
          side: 'right',
          children: [
            { text: '베타 피드백' },
            { text: '온보딩 한 장' },
            { text: '단축키 가이드' },
          ],
        },
      ],
    }),
    project('이번 주 생각', '#8fbfa0', now - 3600000 * 8, {
      text: '이번 주 생각',
      children: [
        {
          text: '읽고 싶은 것',
          side: 'left',
          children: [{ text: '디자인 에세이' }, { text: '시스템 노트' }],
        },
        {
          text: '만들 것',
          side: 'right',
          children: [{ text: '아침 루틴 맵' }, { text: '여행 계획' }],
        },
      ],
    }),
  ]
}

export function emptyProject(name: string, color: string): Project {
  const id = uid()
  const now = Date.now()
  const root: MapNode = {
    id,
    text: name,
    parentId: null,
    children: [],
    collapsed: false,
    side: 'right',
  }
  return {
    id: uid(),
    name,
    color,
    createdAt: now,
    updatedAt: now,
    rootId: id,
    nodes: { [id]: root },
  }
}
