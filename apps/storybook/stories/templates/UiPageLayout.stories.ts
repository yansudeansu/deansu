import {
  UiFooter,
  UiHeader,
  UiHeading,
  UiLink,
  UiLogo,
  UiPageLayout,
  UiText,
  type UiPageLayoutProps,
} from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'

interface PageLayoutStoryArgs extends UiPageLayoutProps {
  readonly title: string
  readonly description: string
  readonly showHeader: boolean
  readonly showFooter: boolean
}

const meta = {
  title: 'Templates/Page Layout',
  component: UiPageLayout,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'A full-height page template with a semantic main content region and optional header and footer slots.',
      },
    },
  },
  args: {
    mainId: 'main-content',
    contentWidth: 'default',
    title: 'Documentation',
    description: 'Learn how to analyze CSS relationships, custom properties and style conflicts.',
    showHeader: true,
    showFooter: true,
  },
  argTypes: {
    contentWidth: {
      control: 'select',
      options: ['default', 'wide'],
      description: 'Width of the main content region.',
    },
    mainId: {
      control: 'text',
      description: 'Identifier of the main content region.',
    },
    title: {
      control: 'text',
      description: 'Example page heading.',
      table: {
        category: 'Story',
      },
    },
    description: {
      control: 'text',
      description: 'Example page content.',
      table: {
        category: 'Story',
      },
    },
    showHeader: {
      control: 'boolean',
      description: 'Provide a site header through the header slot.',
      table: {
        category: 'Story',
      },
    },
    showFooter: {
      control: 'boolean',
      description: 'Provide a site footer through the footer slot.',
      table: {
        category: 'Story',
      },
    },
  },
  render: (args) => ({
    components: { UiFooter, UiHeader, UiHeading, UiLink, UiLogo, UiPageLayout, UiText },
    setup: () => ({ args }),
    template: `
      <ui-page-layout :main-id="args.mainId" :content-width="args.contentWidth">
        <template v-if="args.showHeader" #header>
          <ui-header
            :links="[
              {
                href: '#' + (args.mainId ?? 'main-content'),
                label: 'Documentation',
              },
            ]"
          >
            <template #logo>
              <ui-link
                href="https://deansu.jp"
                target="_blank"
                rel="noopener noreferrer"
              >
                <ui-logo name="Deansu" />
              </ui-link>
            </template>
          </ui-header>
        </template>

        <ui-heading :level="1">{{ args.title }}</ui-heading>
        <ui-text>{{ args.description }}</ui-text>

        <template v-if="args.showFooter" #footer>
          <ui-footer>
            <ui-text as="span" variant="label" tone="muted">
              Released under
              <ui-link
                href="https://opensource.org/license/MIT"
                target="_blank"
                rel="noopener noreferrer"
              >
                MIT
              </ui-link>
            </ui-text>
          </ui-footer>
        </template>
      </ui-page-layout>
    `,
  }),
} satisfies Meta<PageLayoutStoryArgs>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const ContentOnly: Story = {
  args: {
    mainId: 'standalone-content',
    showHeader: false,
    showFooter: false,
  },
}

export const Wide: Story = {
  args: {
    contentWidth: 'wide',
    title: 'Workspace',
    description: 'A wide content region for multi-panel tools and workspaces.',
  },
}
