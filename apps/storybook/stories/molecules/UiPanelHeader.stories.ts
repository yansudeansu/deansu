import { UiIconButton, UiPanelHeader, type UiPanelHeaderProps } from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'

const meta = {
  title: 'Molecules/Panel Header',
  component: UiPanelHeader,
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component: 'A compact semantic panel heading with optional contextual actions.',
      },
    },
  },
  args: {
    heading: 'Files',
    level: 2,
  },
  argTypes: {
    level: {
      control: 'inline-radio',
      options: [1, 2, 3, 4, 5, 6],
    },
  },
} satisfies Meta<UiPanelHeaderProps>

export default meta

type Story = StoryObj<UiPanelHeaderProps>

export const Default: Story = {}

export const FileActions: Story = {
  render: (args) => ({
    components: { UiPanelHeader, UiIconButton },
    setup: () => ({ args }),
    template: `
      <ui-panel-header v-bind="args">
        <template #actions>
          <ui-icon-button icon="file-plus" label="New file" size="sm" />
          <ui-icon-button icon="folder-plus" label="New folder" size="sm" />
          <ui-icon-button icon="edit" label="Rename selected item" size="sm" />
          <ui-icon-button icon="trash" label="Delete selected item" size="sm" />
        </template>
      </ui-panel-header>
    `,
  }),
}

export const Analysis: Story = {
  args: {
    heading: 'Analysis',
  },
  render: (args) => ({
    components: { UiPanelHeader, UiIconButton },
    setup: () => ({ args }),
    template: `
      <ui-panel-header v-bind="args">
        <template #actions>
          <ui-icon-button icon="maximize" label="Expand analysis" size="sm" />
        </template>
      </ui-panel-header>
    `,
  }),
}
