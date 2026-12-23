import type { StorybookConfig } from '@storybook/vue3-vite'

const config: StorybookConfig = {
  stories: ['../stories/**/*.stories.ts'],
  storySorts: [
    {
      order: [
        'Welcome',
        'Foundations',
        ['Colors', 'Typography', 'Dimensions', 'Surfaces', 'Motion'],
        'Atoms',
        'Molecules',
        'Organisms',
        'Templates',
      ],
    },
  ],
  addons: ['@storybook/addon-docs', '@storybook/addon-a11y', '@storybook/addon-vitest'],
  framework: {
    name: '@storybook/vue3-vite',
    options: {},
  },
  async viteFinal(config, { configType }) {
    if (configType !== 'PRODUCTION') {
      return config
    }

    const { mergeConfig } = await import('vite')

    return mergeConfig(config, {
      build: {
        license: {
          fileName: 'bundled-licenses.json',
        },
      },
    })
  },
  core: {
    disableTelemetry: true,
  },
}

export default config
