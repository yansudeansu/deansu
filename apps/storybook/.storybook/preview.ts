import '@deansu/ui/styles.css'
import type { Preview } from '@storybook/vue3-vite'
import { ThemedDocsContainer } from './ThemedDocsContainer.js'
import './preview.css'

const preview: Preview = {
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    backgrounds: {
      disable: true,
    },
    docs: {
      container: ThemedDocsContainer,
    },
    a11y: {
      test: 'error',
    },
  },
  globalTypes: {
    theme: {
      description: 'Deansu theme preference',
      toolbar: {
        title: 'Theme',
        icon: 'mirror',
        items: [
          { value: 'light', title: 'Light' },
          { value: 'system', title: 'System' },
          { value: 'dark', title: 'Dark' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: {
    theme: 'system',
  },
  decorators: [
    (story, context) => {
      const theme: unknown = context.globals.theme

      document.documentElement.dataset.theme =
        theme === 'light' || theme === 'dark' ? theme : 'system'

      return story()
    },
  ],
}

export default preview
