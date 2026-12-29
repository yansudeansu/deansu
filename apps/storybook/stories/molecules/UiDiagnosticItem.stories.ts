import { UiDiagnosticItem, UiSourceLocation, UiText } from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import './UiDiagnosticItem.stories.css'

const meta = {
  title: 'Molecules/Diagnostic Item',
  component: UiDiagnosticItem,
  args: {
    severity: 'warning',
    severityLabel: 'Warning',
    title: 'Potentially unresolved custom property',
    description: 'No definition of --card-color was found in the analyzed workspace.',
  },
  render: (args) => ({
    components: { UiDiagnosticItem, UiSourceLocation },
    setup() {
      return { args }
    },
    template: `
      <div class="diagnostic-item-story">
        <ui-diagnostic-item v-bind="args">
          <template #source>
            <ui-source-location label="Card.vue:13:3" read-only />
          </template>
        </ui-diagnostic-item>
      </div>
    `,
  }),
} satisfies Meta<typeof UiDiagnosticItem>

export default meta

type Story = StoryObj<typeof meta>

export const UnresolvedCustomProperty: Story = {}

export const MissingResource: Story = {
  args: {
    title: 'Missing stylesheet',
    description: 'Resource missing: ./theme.css',
  },
  render: (args) => ({
    components: { UiDiagnosticItem, UiSourceLocation },
    setup() {
      return { args }
    },
    template: `
      <div class="diagnostic-item-story">
        <ui-diagnostic-item v-bind="args">
          <template #source>
            <ui-source-location label="global.css:2:1" read-only />
          </template>
        </ui-diagnostic-item>
      </div>
    `,
  }),
}

export const RelatedLocations: Story = {
  args: {
    title: 'Potential resource cycle',
    description: 'global.css → tokens.css → global.css',
  },
  render: (args) => ({
    components: { UiDiagnosticItem, UiSourceLocation, UiText },
    setup() {
      return { args }
    },
    template: `
      <div class="diagnostic-item-story">
        <ui-diagnostic-item v-bind="args">
          <template #source>
            <ui-source-location label="tokens.css:1:1" read-only />
          </template>
          <template #related>
            <ui-text variant="caption" tone="secondary">
              Related locations
            </ui-text>
            <ui-source-location label="global.css:1:1" read-only />
          </template>
        </ui-diagnostic-item>
      </div>
    `,
  }),
}

export const AnalysisLimitation: Story = {
  args: {
    severity: 'info',
    severityLabel: 'Information',
    title: 'Dynamic class reference',
    description: 'The class expression cannot be resolved statically.',
  },
}

export const WithoutLocation: Story = {
  args: {
    title: 'Analysis incomplete',
    description: 'Some resources could not be analyzed.',
  },
  render: (args) => ({
    components: { UiDiagnosticItem },
    setup() {
      return { args }
    },
    template: `
      <div class="diagnostic-item-story">
        <ui-diagnostic-item v-bind="args" />
      </div>
    `,
  }),
}
