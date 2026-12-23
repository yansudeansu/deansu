import { UiFooter, UiLink, UiText, UiThemeSwitcher, type UiThemePreference } from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { useArgs } from 'storybook/preview-api'

interface FooterStoryArgs {
  readonly content: string
  readonly showActions?: boolean
  readonly showLinks?: boolean
  readonly theme: UiThemePreference
}

const meta = {
  title: 'Organisms/Footer',
  component: UiFooter,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'A responsive site footer with content, optional navigation and optional actions slots.',
      },
    },
  },
  args: {
    content: '© 2026 yansudeansu',
    showActions: false,
    showLinks: false,
    theme: 'system',
  },
  argTypes: {
    content: {
      control: 'text',
      description: 'Example content provided through the default slot.',
      table: {
        category: 'Story',
      },
    },
    showActions: {
      control: 'boolean',
      description: 'Provide a theme switcher through the actions slot.',
      table: {
        category: 'Story',
      },
    },
    showLinks: {
      control: 'boolean',
      description: 'Provide project resource links through the navigation slot.',
      table: {
        category: 'Story',
      },
    },
    theme: {
      control: 'inline-radio',
      options: ['light', 'system', 'dark'],
      description: 'Selected preference in the example theme switcher.',
      table: {
        category: 'Story',
      },
    },
  },
  render: (args) => {
    const [, updateArgs] = useArgs<FooterStoryArgs>()

    function updateTheme(theme: UiThemePreference): void {
      updateArgs({ theme })
    }

    return {
      components: { UiFooter, UiLink, UiText, UiThemeSwitcher },
      setup: () => ({ args, updateTheme }),
      template: `
        <ui-footer>
          <ui-text as="span" variant="label" tone="muted">
            {{ args.content }}
          </ui-text>

          <ui-text as="span" variant="label">
            <ui-link
              href="https://opensource.org/license/MIT"
              target="_blank"
              rel="noopener noreferrer"
            >
              MIT License
            </ui-link>
          </ui-text>

          <template v-if="args.showLinks" #navigation>
            <ui-link
              href="https://github.com/yansudeansu/deansu"
              target="_blank"
              rel="noopener noreferrer"
            >
              GitHub
            </ui-link>

            <ui-link
              href="https://yansudeansu.github.io/deansu/storybook/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Storybook
            </ui-link>
          </template>

          <template v-if="args.showActions" #actions>
            <ui-text
              v-if="args.showLinks"
              as="span"
              variant="label"
              tone="muted"
              aria-hidden="true"
            >
              Appearance
            </ui-text>

            <ui-theme-switcher
              :model-value="args.theme"
              :label="args.showLinks ? 'Appearance' : 'Theme'"
              @update:model-value="updateTheme"
            />
          </template>
        </ui-footer>
      `,
    }
  },
} satisfies Meta<FooterStoryArgs>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const WithActions: Story = {
  args: {
    showActions: true,
  },
}

export const Complete: Story = {
  args: {
    showActions: true,
    showLinks: true,
  },
}
