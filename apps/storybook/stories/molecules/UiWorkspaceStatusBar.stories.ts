import { UiText, UiWorkspaceStatusBar } from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'

interface StoryProps {
  readonly files: string
  readonly language: string
  readonly status: string
}

const meta = {
  title: 'Molecules/Workspace Status Bar',
  component: UiWorkspaceStatusBar,
  parameters: {
    layout: 'padded',
  },
  args: {
    files: '4 files',
    language: 'Vue',
    status: 'Analysis ready',
  },
  render: (args) => ({
    components: { UiText, UiWorkspaceStatusBar },
    setup() {
      return { args }
    },
    template: `
      <ui-workspace-status-bar>
        <ui-text as="span" variant="caption" tone="secondary">
          {{ args.files }}
        </ui-text>

        <ui-text
          v-if="args.language"
          as="span"
          variant="caption"
          tone="secondary"
        >
          {{ args.language }}
        </ui-text>

        <ui-text
          as="span"
          variant="caption"
          tone="secondary"
          role="status"
        >
          {{ args.status }}
        </ui-text>

        <template #trailing>
          <ui-text as="span" variant="caption" tone="secondary">
            Local analysis, no code execution
          </ui-text>
        </template>
      </ui-workspace-status-bar>
    `,
  }),
} satisfies Meta<StoryProps>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Empty: Story = {
  args: {
    files: '0 files',
    language: '',
    status: 'No documents',
  },
}

export const Analyzing: Story = {
  args: {
    status: 'Analyzing documents…',
  },
}

export const Error: Story = {
  args: {
    status: 'Analysis failed',
  },
}
