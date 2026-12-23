import { describe, expect, it, vi } from 'vitest'

describe('website entry point', () => {
  it('initializes and mounts the application with browser routing', async () => {
    window.history.replaceState(null, '', '/')

    const container = document.createElement('div')

    container.id = 'app'
    document.body.append(container)

    const { app } = await import('../src/main.js')

    try {
      await vi.waitFor(() => {
        expect(container.querySelector('main h1')?.textContent).toBe('Understand your CSS.')
      })

      expect(container.querySelector('header nav a')?.getAttribute('href')).toBe('/')
    } finally {
      app.unmount()
      container.remove()
      window.localStorage.removeItem('deansu-theme')
      document.documentElement.removeAttribute('data-theme')
    }
  })
})
