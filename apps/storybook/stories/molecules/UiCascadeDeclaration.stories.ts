import { UiCascadeDeclaration, UiSourceLocation, UiText } from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import './UiCascadeDeclaration.stories.css'

const meta = {
  title: 'Molecules/Cascade Declaration',
  component: UiCascadeDeclaration,
  args: {
    selector: '.card',
    property: 'padding',
    value: 'var(--card-spacing)',
    reason: 'Highest priority',
    kind: 'leading',
    specificity: '0,1,0',
    important: false,
  },
} satisfies Meta<typeof UiCascadeDeclaration>

export default meta

type Story = StoryObj<typeof meta>

export const Leading: Story = {}

export const Overridden: Story = {
  args: {
    selector: 'article',
    value: '0',
    reason: 'Lower specificity',
    kind: 'lower',
    specificity: '0,0,1',
  },
}

export const Conditional: Story = {
  args: {
    selector: '.card:hover',
    property: 'color',
    value: 'inherit',
    reason: 'Conditional',
    kind: 'neutral',
    specificity: '0,2,0',
  },
}

export const Important: Story = {
  args: {
    important: true,
    reason: 'Important declaration',
  },
}

export const ComponentContext: Story = {
  args: {
    property: 'color',
    value: 'var(--card-color)',
    reason: 'Not evaluated',
    kind: 'neutral',
  },
  render: (args) => ({
    components: {
      UiCascadeDeclaration,
      UiSourceLocation,
      UiText,
    },
    setup() {
      return { args }
    },
    template: `
      <div class="cascade-declaration-story">
        <ui-cascade-declaration v-bind="args">
          <template #context>
            <ui-text as="span" variant="caption" tone="secondary">
              Component-scoped CSS
            </ui-text>
          </template>

          <template #source>
            <ui-source-location label="Card.vue:13:3" />
          </template>
        </ui-cascade-declaration>
      </div>
    `,
  }),
}
