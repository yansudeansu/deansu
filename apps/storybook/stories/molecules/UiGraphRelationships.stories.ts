import { UiGraphRelationships, type UiGraphRelationshipsProps } from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { useArgs } from 'storybook/preview-api'
import { graphEdges, graphNodes } from '../fixtures/card-graph.js'

const meta = {
  title: 'Molecules/Graph Relationships',
  component: UiGraphRelationships,
  args: {
    nodes: graphNodes,
    edges: graphEdges,
    modelValue: 'card',
    disabled: false,
  },
  render: (args) => {
    const [, updateArgs] = useArgs<UiGraphRelationshipsProps>()

    return {
      components: { UiGraphRelationships },
      setup() {
        function selectNode(value: string | null): void {
          updateArgs({ modelValue: value })
        }

        return { args, selectNode }
      },
      template: `
        <ui-graph-relationships
          v-bind="args"
          @update:model-value="selectNode"
        />
      `,
    }
  },
} satisfies Meta<UiGraphRelationshipsProps>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const WithoutSelection: Story = {
  args: {
    modelValue: null,
  },
}

export const Disabled: Story = {
  args: {
    disabled: true,
  },
}
