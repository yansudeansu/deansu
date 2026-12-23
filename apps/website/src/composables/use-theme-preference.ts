import type { UiThemePreference } from '@deansu/ui'
import { computed, ref } from 'vue'

export type ThemePreference = UiThemePreference

const storageKey = 'deansu-theme'

function readThemePreference(): ThemePreference {
  try {
    const preference = window.localStorage.getItem(storageKey)

    return preference === 'light' || preference === 'dark' ? preference : 'system'
  } catch {
    return 'system'
  }
}

export function useThemePreference() {
  const preference = ref<ThemePreference>(readThemePreference())

  document.documentElement.dataset.theme = preference.value

  return computed({
    get: () => preference.value,

    set(value: ThemePreference) {
      preference.value = value
      document.documentElement.dataset.theme = value

      try {
        window.localStorage.setItem(storageKey, value)
      } catch {
        // The preference remains active when storage is unavailable.
      }
    },
  })
}
