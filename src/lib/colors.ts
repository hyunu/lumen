export const PROJECT_COLORS = [
  '#e2b15a',
  '#8fbfa0',
  '#d4a194',
  '#8bb4c9',
  '#b5a6d4',
  '#e08a6a',
  '#9db87a',
  '#d4c48a',
] as const

const BRANCH_PALETTES: Record<string, string[]> = {
  '#e2b15a': ['#e2b15a', '#d9894a', '#cfc08a', '#e8c9a0'],
  '#8fbfa0': ['#8fbfa0', '#6ea58c', '#b4d0b0', '#87c4b8'],
  '#d4a194': ['#d4a194', '#c47b78', '#e0b8a8', '#d4a0b0'],
  '#8bb4c9': ['#8bb4c9', '#6a96b8', '#a8c8d4', '#7aa8c8'],
  '#b5a6d4': ['#b5a6d4', '#9784c4', '#c8b8dc', '#a090c8'],
  '#e08a6a': ['#e08a6a', '#d06a52', '#e8b090', '#dc9a78'],
  '#9db87a': ['#9db87a', '#7a9a5c', '#b8c898', '#8aac70'],
  '#d4c48a': ['#d4c48a', '#c4a86a', '#e0d4a8', '#c8b878'],
}

export function nextProjectColor(existing: string[]): string {
  const used = new Set(existing)
  return PROJECT_COLORS.find((c) => !used.has(c)) ?? PROJECT_COLORS[existing.length % PROJECT_COLORS.length]
}

export function branchColor(projectColor: string, branchIndex: number): string {
  const palette = BRANCH_PALETTES[projectColor] ?? BRANCH_PALETTES['#e2b15a']
  return palette[branchIndex % palette.length]
}

export function relativeTime(ts: number): string {
  const diff = Date.now() - ts
  const min = Math.floor(diff / 60000)
  if (min < 1) return '방금'
  if (min < 60) return `${min}분 전`
  const hr = Math.floor(min / 60)
  if (hr < 24) return `${hr}시간 전`
  const day = Math.floor(hr / 24)
  if (day < 7) return `${day}일 전`
  return new Date(ts).toLocaleDateString('ko-KR')
}
