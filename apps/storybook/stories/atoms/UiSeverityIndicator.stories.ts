import { UiSeverityIndicator, type UiSeverityIndicatorProps } from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'

import './UiSeverityIndicator.stories.css'

const meta = {
  title: 'Atoms/Severity Indicator',
  component: UiSeverityIndicator,
  parameters: {
    layout: 'centered',
  },
  args: {
    severity: 'warning',
    label: 'Warning',
  },
} satisfies Meta<UiSeverityIndicatorProps>

export default meta

type Story = StoryObj<typeof meta>

export const Error: Story = {
  args: {
    severity: 'error',
    label: 'Error',
  },
}

export const Warning: Story = {}

export const Information: Story = {
  args: {
    severity: 'info',
    label: 'Information',
  },
}

export const Hint: Story = {
  args: {
    severity: 'hint',
    label: 'Hint',
  },
}

export const Count: Story = {
  args: {
    severity: 'warning',
    label: '2 warnings',
    variant: 'count',
    count: 2,
  },
}

export const AllSeverities: Story = {
  render: () => ({
    components: { UiSeverityIndicator },
    template: `
      <div>
        <div><ui-severity-indicator severity="error" label="Error" /></div>
        <div><ui-severity-indicator severity="warning" label="Warning" /></div>
        <div><ui-severity-indicator severity="info" label="Information" /></div>
        <div><ui-severity-indicator severity="hint" label="Hint" /></div>
      </div>
    `,
  }),
}

export const IconOnly: Story = {
  args: {
    variant: 'icon',
  },
}

export const CompactSummary: Story = {
  render: () => ({
    components: { UiSeverityIndicator },
    template: `
      <div class="severity-indicator-story__summary">
        <ui-severity-indicator severity="error" variant="count" :count="0" label="0 errors" />
        <ui-severity-indicator severity="warning" variant="count" :count="2" label="2 warnings" />
        <ui-severity-indicator severity="info" variant="count" :count="1" label="1 informational finding" />
        <ui-severity-indicator severity="hint" variant="count" :count="0" label="0 hints" />
      </div>
    `,
  }),
}
