const cache = new Map<string, number>()

export function clearMeasureCache(): void {
  cache.clear()
}

function measureDom(text: string, font: string): number {
  const key = `${font}::${text}`
  const hit = cache.get(key)
  if (hit !== undefined) return hit
  const el = document.createElement('span')
  el.textContent = text || '아이디어'
  el.style.position = 'absolute'
  el.style.left = '-9999px'
  el.style.top = '0'
  el.style.whiteSpace = 'nowrap'
  el.style.visibility = 'hidden'
  el.style.font = font
  document.body.appendChild(el)
  const width = el.getBoundingClientRect().width
  el.remove()
  const estimated = [...(text || '아이디어')].reduce((sum, ch) => {
    return sum + (ch.charCodeAt(0) > 255 ? 15 : 8.4)
  }, 0)
  const next = Math.max(width, estimated)
  cache.set(key, next)
  return next
}

export function measureText(text: string, font: string): number {
  return measureDom(text, font)
}
