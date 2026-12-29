import { onMounted, onUnmounted, shallowRef } from 'vue'
import type { MermaidAppearance } from '../content/mermaid.js'

export function useDiagramAppearance() {
  const appearance = shallowRef<MermaidAppearance>()
  let observer: MutationObserver | undefined
  let media: MediaQueryList | undefined

  function update(): void {
    const root = document.documentElement
    const preference = root.dataset.theme
    const dark = preference === 'dark' || (preference !== 'light' && media?.matches === true)

    const probe = document.createElement('span')
    probe.hidden = true
    root.append(probe)

    function resolveColor(token: string): string {
      probe.style.color = `var(${token})`
      return getComputedStyle(probe).color
    }

    try {
      appearance.value = {
        dark,
        surface: resolveColor('--deansu-color-surface'),
        text: resolveColor('--deansu-color-text'),
        border: resolveColor('--deansu-color-border'),
        accent: resolveColor('--deansu-color-text-secondary'),
        fontFamily: getComputedStyle(root).getPropertyValue('--deansu-font-family-body').trim(),
      }
    } finally {
      probe.remove()
    }
  }

  onMounted(() => {
    media = window.matchMedia('(prefers-color-scheme: dark)')
    media.addEventListener('change', update)

    observer = new MutationObserver(update)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    })

    update()
  })

  onUnmounted(() => {
    observer?.disconnect()
    media?.removeEventListener('change', update)
  })

  return appearance
}
