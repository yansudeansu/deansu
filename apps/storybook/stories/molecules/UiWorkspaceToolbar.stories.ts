import { UiButton, UiIcon, UiWorkspaceToolbar, type UiWorkspaceToolbarProps } from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'

const meta = {
  title: 'Molecules/Workspace Toolbar',
  component: UiWorkspaceToolbar,
  parameters: {
    layout: 'padded',
  },
  args: {
    heading: 'Workspace',
    level: 2,
  },
  render: (args) => ({
    components: { UiButton, UiIcon, UiWorkspaceToolbar },
    setup() {
      return { args }
    },
    template: `
      <ui-workspace-toolbar v-bind="args">
        <template #actions>
          <ui-button variant="ghost" size="sm">
            <ui-icon name="plus" size="sm" />
            New workspace
          </ui-button>

          <ui-button variant="outline" size="sm">
            <ui-icon name="folder-open" size="sm" />
            Load example
          </ui-button>

          <ui-button variant="outline" size="sm">
            <ui-icon name="monitor" size="sm" />
            Preview
          </ui-button>
        </template>
      </ui-workspace-toolbar>
    `,
  }),
} satisfies Meta<UiWorkspaceToolbarProps>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const WithoutActions: Story = {
  render: (args) => ({
    components: { UiWorkspaceToolbar },
    setup() {
      return { args }
    },
    template: '<ui-workspace-toolbar v-bind="args" />',
  }),
}
