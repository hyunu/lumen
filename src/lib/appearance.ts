export type ThemeId = 'ink' | 'paper' | 'midnight' | 'moss' | 'dusk' | 'snow'
export type FontId = 'lumen' | 'gowun' | 'lg' | 'noto' | 'editorial' | 'geometric' | 'plex'

export type ThemeOption = {
  id: ThemeId
  name: string
  hint: string
  bg: string
  soft: string
  text: string
  accent: string
}

export type FontOption = {
  id: FontId
  name: string
  hint: string
  rootStack: string
  nodeStack: string
  href: string
}

export const THEMES: ThemeOption[] = [
  { id: 'ink', name: '잉크', hint: '따뜻한 암부', bg: '#0b0b0d', soft: '#111114', text: '#f4efe6', accent: '#e2b15a' },
  { id: 'paper', name: '종이', hint: '아이보리 지면', bg: '#f1ece3', soft: '#f7f3ec', text: '#1c1916', accent: '#c4924a' },
  { id: 'midnight', name: '자정', hint: '차가운 남색', bg: '#07090f', soft: '#0e121c', text: '#e8eef8', accent: '#7aa2d4' },
  { id: 'moss', name: '이끼', hint: '숲의 그늘', bg: '#0c100e', soft: '#131a16', text: '#e7f0e8', accent: '#8fbfa0' },
  { id: 'dusk', name: '황혼', hint: '자줏빛 저녁', bg: '#140f14', soft: '#1c161c', text: '#f3eaf0', accent: '#c4a0b8' },
  { id: 'snow', name: '눈', hint: '맑은 낮', bg: '#f4f6f8', soft: '#fbfcfd', text: '#1a222c', accent: '#4d6d92' },
]

export const FONTS: FontOption[] = [
  {
    id: 'lumen',
    name: 'Lumen',
    hint: '세리프 루트 · 산세리프 가지',
    rootStack: 'Fraunces, "Noto Serif KR", serif',
    nodeStack: 'Outfit, "Noto Sans KR", sans-serif',
    href: 'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Noto+Sans+KR:wght@400;500&family=Noto+Serif+KR:wght@500;600&family=Outfit:wght@400;500;600&display=swap',
  },
  {
    id: 'gowun',
    name: '고운',
    hint: '한글 바탕과 돋움',
    rootStack: '"Gowun Batang", "Noto Serif KR", serif',
    nodeStack: '"Gowun Dodum", "Noto Sans KR", sans-serif',
    href: 'https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@400;700&family=Gowun+Dodum&family=Noto+Sans+KR:wght@400;500&family=Noto+Serif+KR:wght@500;600&display=swap',
  },
  {
    id: 'lg',
    name: 'LG스마트체',
    hint: '이 맥에 설치된 LG 본문체',
    rootStack: '"LG스마트체", "Noto Sans KR", sans-serif',
    nodeStack: '"LG스마트체", "Noto Sans KR", sans-serif',
    href: 'https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;600&display=swap',
  },
  {
    id: 'noto',
    name: 'Noto',
    hint: '가장 또렷한 한글',
    rootStack: '"Noto Serif KR", serif',
    nodeStack: '"Noto Sans KR", sans-serif',
    href: 'https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;600&family=Noto+Serif+KR:wght@500;600&display=swap',
  },
  {
    id: 'editorial',
    name: '에디토리얼',
    hint: '잡지처럼 긴 호흡',
    rootStack: 'Newsreader, "Noto Serif KR", serif',
    nodeStack: '"Source Sans 3", "Noto Sans KR", sans-serif',
    href: 'https://fonts.googleapis.com/css2?family=Newsreader:opsz,wght@6..72,500;6..72,600&family=Noto+Sans+KR:wght@400;500&family=Noto+Serif+KR:wght@500;600&family=Source+Sans+3:wght@400;500;600&display=swap',
  },
  {
    id: 'geometric',
    name: '기하',
    hint: '각진 디스플레이',
    rootStack: 'Syne, "Noto Sans KR", sans-serif',
    nodeStack: 'Figtree, "Noto Sans KR", sans-serif',
    href: 'https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600&family=Noto+Sans+KR:wght@400;500;600&family=Syne:wght@500;600;700&display=swap',
  },
  {
    id: 'plex',
    name: 'Plex',
    hint: '단정한 본문체',
    rootStack: '"IBM Plex Serif", "Noto Serif KR", serif',
    nodeStack: '"IBM Plex Sans KR", "Noto Sans KR", sans-serif',
    href: 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+KR:wght@400;500&family=IBM+Plex+Serif:wght@500;600&family=Noto+Sans+KR:wght@400;500&family=Noto+Serif+KR:wght@500;600&display=swap',
  },
]

const THEME_IDS = new Set<string>(THEMES.map((t) => t.id))
const FONT_IDS = new Set<string>(FONTS.map((f) => f.id))

export function normalizeTheme(id: unknown): ThemeId {
  if (id === 'dark') return 'ink'
  if (id === 'light') return 'paper'
  if (typeof id === 'string' && THEME_IDS.has(id)) return id as ThemeId
  return 'ink'
}

export function normalizeFont(id: unknown): FontId {
  if (typeof id === 'string' && FONT_IDS.has(id)) return id as FontId
  return 'lumen'
}

export function fontOf(id: FontId): FontOption {
  return FONTS.find((f) => f.id === id) ?? FONTS[0]
}

export function themeOf(id: ThemeId): ThemeOption {
  return THEMES.find((t) => t.id === id) ?? THEMES[0]
}

export function measureFonts(fontId: FontId): { root: string; node: string } {
  const font = fontOf(fontId)
  return {
    root: `600 22px ${font.rootStack}`,
    node: `500 14.5px ${font.nodeStack}`,
  }
}

export function applyAppearance(themeId: ThemeId, fontId: FontId): void {
  const font = fontOf(fontId)
  const root = document.documentElement
  root.dataset.theme = themeId
  root.style.setProperty('--font-sans', font.nodeStack)
  root.style.setProperty('--font-serif', font.rootStack)

  let link = document.getElementById('lumen-fonts') as HTMLLinkElement | null
  if (!link) {
    link = document.createElement('link')
    link.id = 'lumen-fonts'
    link.rel = 'stylesheet'
    document.head.appendChild(link)
  }
  if (link.href !== font.href) link.href = font.href
}
