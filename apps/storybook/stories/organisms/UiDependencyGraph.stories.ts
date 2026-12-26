import { UiDependencyGraph, type UiDependencyGraphProps } from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { useArgs } from 'storybook/preview-api'
import { expect, fn } from 'storybook/test'
import { ref, watch } from 'vue'
import {
  conflictGraphEdges,
  conflictGraphNodes,
  dependencyGraphEdges,
  dependencyGraphNodes,
  largeGraphEdges,
  largeGraphNodes,
} from './dependency-graph-fixtures.js'

interface DependencyGraphStoryArgs extends UiDependencyGraphProps {
  readonly 'onUpdate:modelValue'?: (value: string | null) => void
}

const meta = {
  title: 'Organisms/DependencyGraph',
  component: UiDependencyGraph,
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'An interactive dependency graph with semantic node and relationship tones, zooming, panning, keyboard navigation and an accessible relationship list. Graph data and selection are controlled by the consuming application.',
      },
    },
  },
  args: {
    nodes: dependencyGraphNodes,
    edges: dependencyGraphEdges,
    modelValue: null,
    label: 'Style dependency graph',
    disabled: false,
    emptyMessage: 'No graph nodes available.',
    'onUpdate:modelValue': fn(),
  },
  argTypes: {
    nodes: {
      control: 'object',
      description: 'Graph nodes supplied by the consumer.',
    },
    edges: {
      control: 'object',
      description: 'Relationships between graph nodes.',
    },
    modelValue: {
      control: 'text',
      description: 'The selected node identifier, or null.',
    },
    label: {
      control: 'text',
      description: 'Accessible name of the graph.',
    },
    disabled: {
      control: 'boolean',
      description: 'Disable graph interaction.',
    },
    emptyMessage: {
      control: 'text',
      description: 'Message displayed when no nodes are available.',
    },
    'onUpdate:modelValue': {
      control: false,
    },
  },
  render: (args) => {
    const [, updateArgs] = useArgs<DependencyGraphStoryArgs>()

    return {
      components: { UiDependencyGraph },
      setup() {
        const selection = ref(args.modelValue)

        watch(
          () => args.modelValue,
          (value) => {
            selection.value = value
          },
        )

        function updateSelection(value: string | null): void {
          selection.value = value
          updateArgs({ modelValue: value })
          args['onUpdate:modelValue']?.(value)
        }

        return { args, selection, updateSelection }
      },
      template: `
        <ui-dependency-graph
          :nodes="args.nodes"
          :edges="args.edges"
          :model-value="selection"
          :label="args.label"
          :disabled="args.disabled"
          :empty-message="args.emptyMessage"
          @update:model-value="updateSelection"
        />
      `,
    }
  },
} satisfies Meta<DependencyGraphStoryArgs>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const WithSelection: Story = {
  args: {
    modelValue: 'class-symbol',
  },
}

export const PotentialConflicts: Story = {
  args: {
    nodes: conflictGraphNodes,
    edges: conflictGraphEdges,
    modelValue: 'first-candidate',
  },
}

export const Empty: Story = {
  args: {
    nodes: [],
    edges: [],
  },
  play: async ({ canvas, args }) => {
    await expect(canvas.getByText(args.emptyMessage ?? 'No graph nodes available.')).toBeVisible()

    await expect(canvas.queryByRole('button', { name: 'Zoom in' })).not.toBeInTheDocument()
  },
}

export const Disabled: Story = {
  args: {
    disabled: true,
    modelValue: 'class-symbol',
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Zoom in' })).toBeDisabled()

    await expect(canvas.getByRole('button', { name: 'Zoom out' })).toBeDisabled()
  },
}

export const LargeGraph: Story = {
  args: {
    nodes: largeGraphNodes,
    edges: largeGraphEdges,
  },
  parameters: {
    docs: {
      description: {
        story:
          'A representative graph containing 1,500 nodes and 1,499 relationships. The canvas uses viewport-aware rendering, while the relationship list retains access to the complete graph.',
      },
    },
  },
}

export const Selection: Story = {
  tags: ['!autodocs'],
  play: async ({ canvas, userEvent, args }) => {
    const node = canvas.getByRole('button', {
      name: /^\.button, Class definition$/,
    })

    await userEvent.click(node)

    await expect(args['onUpdate:modelValue']).toHaveBeenCalledWith('class-definition')

    await expect(node).toHaveAttribute('aria-pressed', 'true')
  },
}

export const ListPresentation: Story = {
  tags: ['!autodocs'],
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('radio', { name: 'List' }))

    await expect(canvas.getByRole('group', { name: `${args.label} list` })).toBeVisible()

    const node = canvas.getByRole('button', {
      name: /^\.button, Class definition$/,
    })

    await userEvent.click(node)

    await expect(args['onUpdate:modelValue']).toHaveBeenCalledWith('class-definition')

    await expect(node).toHaveAttribute('aria-pressed', 'true')

    await userEvent.click(canvas.getByRole('radio', { name: 'Graph' }))

    await expect(
      canvas.getByRole('button', {
        name: /^\.button, Class definition$/,
      }),
    ).toHaveAttribute('aria-pressed', 'true')
  },
}
