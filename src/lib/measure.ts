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
    return sum + (ch.charCodeAt(0) > 255 ? 14 : 8)
  }, 0)
  // DOM 측정값이 있으면 그대로 사용한다. (추정값과 max를 취하면 실제 글자보다 넓게 잡힘)
  const next = width > 0 ? width : estimated
  cache.set(key, next)
  return next
}

export function measureText(text: string, font: string): number {
  return measureDom(text, font)
}
