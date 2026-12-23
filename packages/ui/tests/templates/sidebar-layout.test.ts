import { describe, expect, it } from 'vitest'
import { createApp, h } from 'vue'
import UiSidebarLayout from '../../src/templates/sidebar-layout/UiSidebarLayout.vue'

describe('UiSidebarLayout', () => {
  it('renders sidebar and content slots without introducing another main landmark', () => {
    const container = document.createElement('div')
    const app = createApp({
      render: () =>
        h(UiSidebarLayout, null, {
          sidebar: () => h('nav', { 'aria-label': 'Documentation' }, 'Sidebar navigation'),
          default: () => h('article', 'Documentation content'),
        }),
    })

    app.mount(container)

    try {
      const sidebar = container.querySelector('.ui-sidebar-layout__sidebar')
      const content = container.querySelector('.ui-sidebar-layout__content')

      expect(sidebar?.querySelector('nav')?.textContent).toBe('Sidebar navigation')
      expect(content?.querySelector('article')?.textContent).toBe('Documentation content')
      expect(container.querySelector('main')).toBeNull()
    } finally {
      app.unmount()
    }
  })
})
