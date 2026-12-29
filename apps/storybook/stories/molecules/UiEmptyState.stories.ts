import { UiButton, UiEmptyState, UiIcon, type UiEmptyStateProps } from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'

const meta = {
  title: 'Molecules/Empty State',
  component: UiEmptyState,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'An empty state with a semantic heading, optional decorative icon, description and contextual actions.',
      },
    },
  },
  args: {
    heading: 'No files yet',
    level: 2,
    description: 'Create a file to start your workspace.',
  },
  argTypes: {
    level: {
      control: 'inline-radio',
      options: [1, 2, 3, 4, 5, 6],
    },
  },
} satisfies Meta<UiEmptyStateProps>

export default meta

type Story = StoryObj<UiEmptyStateProps>

export const Default: Story = {
  args: {
    icon: 'folder-open',
  },
}

export const WithoutIcon: Story = {}

export const FileExplorer: Story = {
  args: { icon: 'folder-open' },
  render: (args) => ({
    components: { UiEmptyState, UiButton, UiIcon },
    setup: () => ({ args }),
    template: `
      <ui-empty-state v-bind="args">
        <template #actions>
          <ui-button variant="outline" size="sm">
            <ui-icon name="plus" size="sm" />
            New file
          </ui-button>
        </template>
      </ui-empty-state>
    `,
  }),
}

export const SourceEditor: Story = {
  args: {
    heading: 'No file open',
    description: 'Create a file or explore an example.',
    icon: 'file',
  },
  render: (args) => ({
    components: { UiEmptyState, UiButton },
    setup: () => ({ args }),
    template: `
      <ui-empty-state v-bind="args">
        <template #actions>
          <ui-button variant="outline" size="sm">
            Load example
          </ui-button>
        </template>
      </ui-empty-state>
    `,
  }),
}
