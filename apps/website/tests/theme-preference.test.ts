import { afterEach, describe, expect, it, vi } from 'vitest'
import { useThemePreference } from '../src/composables/use-theme-preference.js'

afterEach(() => {
  window.localStorage.removeItem('deansu-theme')
  document.documentElement.removeAttribute('data-theme')
})

describe('useThemePreference', () => {
  it('defaults to the system preference', () => {
    const preference = useThemePreference()

    expect(preference.value).toBe('system')
    expect(document.documentElement.dataset.theme).toBe('system')
  })

  it.each(['light', 'dark'] as const)('restores the saved %s preference', (theme) => {
    window.localStorage.setItem('deansu-theme', theme)

    const preference = useThemePreference()

    expect(preference.value).toBe(theme)
    expect(document.documentElement.dataset.theme).toBe(theme)
  })

  it('falls back to system for an invalid stored preference', () => {
    window.localStorage.setItem('deansu-theme', 'invalid')

    const preference = useThemePreference()

    expect(preference.value).toBe('system')
    expect(document.documentElement.dataset.theme).toBe('system')
  })

  it.each(['light', 'dark', 'system'] as const)('applies and persists %s', (theme) => {
    const preference = useThemePreference()

    preference.value = theme

    expect(preference.value).toBe(theme)
    expect(document.documentElement.dataset.theme).toBe(theme)
    expect(window.localStorage.getItem('deansu-theme')).toBe(theme)
  })

  it('defaults to system when storage cannot be read', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('Storage unavailable')
    })

    const preference = useThemePreference()

    expect(preference.value).toBe('system')
    expect(document.documentElement.dataset.theme).toBe('system')
  })

  it('applies the preference even when storage cannot be written', () => {
    const preference = useThemePreference()

    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Storage unavailable')
    })

    preference.value = 'dark'

    expect(preference.value).toBe('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
  })
})
