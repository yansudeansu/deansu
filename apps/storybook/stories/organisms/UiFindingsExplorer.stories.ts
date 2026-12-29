import { UiFindingsExplorer } from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { cardExplorerCategories } from '../fixtures/card-explorer.js'
import './UiFindingsExplorer.stories.css'

const meta = {
  title: 'Organisms/Findings Explorer',
  component: UiFindingsExplorer,
  args: {
    categories: cardExplorerCategories,
    level: 3,
    disabled: false,
  },
  render: (args) => ({
    components: { UiFindingsExplorer },
    setup() {
      return { args }
    },
    template: `
      <div class="findings-explorer-story">
        <ui-findings-explorer v-bind="args" />
      </div>
    `,
  }),
} satisfies Meta<typeof UiFindingsExplorer>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Empty: Story = {
  args: {
    categories: [],
  },
}

export const Disabled: Story = {
  args: {
    disabled: true,
  },
}
