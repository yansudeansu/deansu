import { UiDiagnosticsPanel } from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import {
  cardDiagnostics,
  diagnosticSummaries,
  problematicCardDiagnostics,
} from '../fixtures/card-diagnostics.js'
import './UiDiagnosticsPanel.stories.css'

const meta = {
  title: 'Organisms/Diagnostics Panel',
  component: UiDiagnosticsPanel,
  args: {
    diagnostics: problematicCardDiagnostics,
    summaries: diagnosticSummaries,
    level: 3,
    disabled: false,
  },
  render: (args) => ({
    components: { UiDiagnosticsPanel },
    setup() {
      return { args }
    },
    template: `
      <div class="diagnostics-panel-story">
        <ui-diagnostics-panel v-bind="args" />
      </div>
    `,
  }),
} satisfies Meta<typeof UiDiagnosticsPanel>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Card: Story = {
  args: {
    diagnostics: cardDiagnostics,
  },
}

export const CleanWorkspace: Story = {
  args: {
    diagnostics: [],
  },
}

export const Disabled: Story = {
  args: {
    disabled: true,
  },
}
