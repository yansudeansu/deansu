import { DocsContainer } from '@storybook/addon-docs/blocks'
import { createElement, useSyncExternalStore, type ComponentProps } from 'react'
import { themes } from 'storybook/theming'

type DocsTheme = 'light' | 'dark'

function getTheme(): DocsTheme {
  const preference = document.documentElement.dataset.theme

  if (preference === 'light' || preference === 'dark') {
    return preference
  }

  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function subscribe(onChange: () => void): () => void {
  const media = window.matchMedia('(prefers-color-scheme: dark)')
  const observer = new MutationObserver(onChange)

  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  })

  media.addEventListener('change', onChange)

  return () => {
    observer.disconnect()
    media.removeEventListener('change', onChange)
  }
}

export function ThemedDocsContainer(props: ComponentProps<typeof DocsContainer>) {
  const theme = useSyncExternalStore(subscribe, getTheme)

  return createElement(DocsContainer, {
    ...props,
    theme: theme === 'dark' ? themes.dark : themes.light,
  })
}
