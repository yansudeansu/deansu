import { describe, expect, it } from 'vitest'
import { createApp, h } from 'vue'
import UiPageLayout from '../../src/templates/page-layout/UiPageLayout.vue'

describe('UiPageLayout', () => {
  it('renders the header, main content and footer in document order', () => {
    const container = document.createElement('div')
    const app = createApp({
      render: () =>
        h(UiPageLayout, null, {
          header: () => h('header', 'Header'),
          default: () => h('h1', 'Page content'),
          footer: () => h('footer', 'Footer'),
        }),
    })

    app.mount(container)

    try {
      const layout = container.firstElementChild
      const children = Array.from(layout?.children ?? [])

      expect(children.map((element) => element.tagName)).toEqual(['HEADER', 'MAIN', 'FOOTER'])
      expect(container.querySelector('main#main-content h1')?.textContent).toBe('Page content')
    } finally {
      app.unmount()
    }
  })

  it('supports a custom main content identifier', () => {
    const container = document.createElement('div')
    const app = createApp(UiPageLayout, {
      mainId: 'documentation-content',
    })

    app.mount(container)

    try {
      expect(container.querySelector('main')?.id).toBe('documentation-content')
    } finally {
      app.unmount()
    }
  })
})
