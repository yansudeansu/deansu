import { storybookTest } from '@storybook/addon-vitest/vitest-plugin'
import { playwright } from '@vitest/browser-playwright'
import { resolve } from 'node:path'
import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config.js'

const browsers = ['chromium', 'firefox', 'webkit'] as const

function selectBrowsers() {
  const selected = process.env.STORYBOOK_BROWSER

  if (selected === undefined) {
    return browsers
  }

  const browser = browsers.find((candidate) => candidate === selected)

  if (browser === undefined) {
    throw new Error(
      `Invalid STORYBOOK_BROWSER: ${selected}. Expected one of: ${browsers.join(', ')}.`,
    )
  }

  return [browser]
}

function browserConfig() {
  return {
    enabled: true,
    provider: playwright({}),
    headless: true,
    instances: selectBrowsers().map((browser) => ({ browser })),
  }
}

function storybookProject(theme: 'light' | 'dark') {
  return {
    extends: true as const,
    plugins: [
      storybookTest({
        configDir: resolve(import.meta.dirname, '.storybook'),
        initialGlobals: { theme },
      }),
    ],
    test: {
      name: `storybook-${theme}`,
      browser: browserConfig(),
    },
  }
}

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      globals: false,
      allowOnly: false,
      passWithNoTests: false,
      onConsoleLog(log, type) {
        // Remove when https://github.com/vitest-dev/vitest/issues/11177 is resolved.
        return !(
          type === 'stderr' &&
          log.trim() ===
            '[@vue/compiler-core] decodeEntities option is passed but will be ignored in non-browser builds.'
        )
      },
      projects: [
        storybookProject('light'),
        storybookProject('dark'),
        {
          extends: true,
          test: {
            name: 'native',
            include: ['stories/**/*.browser.test.ts'],
            browser: browserConfig(),
          },
        },
      ],
    },
  }),
)
