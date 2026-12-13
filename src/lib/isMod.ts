export function isMod(e: { metaKey: boolean; ctrlKey: boolean }): boolean {
  return e.metaKey || e.ctrlKey
}

export function isComposingEvent(e: { isComposing: boolean; key: string }): boolean {
  return e.isComposing || e.key === 'Process'
}
