import { UiSearch, type UiSearchProps, type UiSearchResult } from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { useArgs } from 'storybook/preview-api'
import { expect, fn } from 'storybook/test'
import { computed, ref, watch } from 'vue'
import { documentationResults, filterSearchResults } from './search-fixtures.js'

interface SearchStoryArgs extends UiSearchProps {
  readonly 'onUpdate:modelValue'?: (value: string) => void
  readonly onSelect?: (result: UiSearchResult) => void
}

const meta = {
  title: 'Organisms/Search',
  component: UiSearch,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'A modal search interface with an editable combobox, keyboard-accessible results, optional global shortcut and focus restoration. Search results are supplied by the consuming application.',
      },
    },
  },
  args: {
    modelValue: '',
    results: documentationResults,
    label: 'Search documentation',
    placeholder: 'Search docs...',
    emptyMessage: 'No matching documentation found.',
    shortcut: false,
    'onUpdate:modelValue': fn(),
    onSelect: fn(),
  },
  argTypes: {
    modelValue: {
      control: 'text',
      description: 'The current search query.',
    },
    results: {
      control: 'object',
      description:
        'Results supplied by the consumer. This story filters the supplied sample collection against the current query.',
    },
    label: {
      control: 'text',
      description: 'Visible button label and accessible name of the search interface.',
    },
    placeholder: {
      control: 'text',
    },
    emptyMessage: {
      control: 'text',
    },
    shortcut: {
      control: 'boolean',
      description: 'Enable the platform-specific search keyboard shortcut.',
    },
    'onUpdate:modelValue': {
      control: false,
    },
    onSelect: {
      control: false,
    },
  },
  render: (args) => {
    const [, updateArgs] = useArgs<SearchStoryArgs>()

    return {
      components: { UiSearch },
      setup() {
        const query = ref(args.modelValue)
        const results = computed(() => filterSearchResults(args.results, query.value))

        watch(
          () => args.modelValue,
          (value) => {
            query.value = value
          },
        )

        function updateQuery(value: string): void {
          query.value = value
          updateArgs({ modelValue: value })
          args['onUpdate:modelValue']?.(value)
        }

        function selectResult(result: UiSearchResult): void {
          args.onSelect?.(result)
        }

        return { args, query, results, updateQuery, selectResult }
      },
      template: `
        <ui-search
          :model-value="query"
          :results="results"
          :label="args.label"
          :placeholder="args.placeholder"
          :empty-message="args.emptyMessage"
          :shortcut="args.shortcut"
          @update:model-value="updateQuery"
          @select="selectResult"
        />
      `,
    }
  },
} satisfies Meta<SearchStoryArgs>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const WithResults: Story = {
  args: {
    modelValue: 'class',
  },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: args.label }))

    await expect(canvas.getByRole('dialog', { name: args.label })).toBeVisible()
    await expect(canvas.getByRole('combobox', { name: args.label })).toHaveFocus()
    await expect(canvas.getByRole('listbox')).toBeVisible()
  },
}

export const NoResults: Story = {
  args: {
    modelValue: 'nonexistent',
  },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: args.label }))

    await expect(canvas.getByRole('dialog', { name: args.label })).toBeVisible()
    await expect(canvas.getByRole('combobox', { name: args.label })).toHaveFocus()
    await expect(canvas.getByRole('status')).toHaveTextContent('No matching documentation found.')
  },
}

export const WithShortcut: Story = {
  args: {
    shortcut: true,
  },
}

export const CustomMessages: Story = {
  args: {
    label: 'Find styles',
    placeholder: 'Search styles...',
    emptyMessage: 'No matching styles found.',
  },
}

export const KeyboardSelection: Story = {
  tags: ['!autodocs'],
  play: async ({ canvas, userEvent, args }) => {
    const trigger = canvas.getByRole('button', { name: args.label })
    const query = 'a'
    const result = filterSearchResults(args.results, query)[1]

    if (!result) {
      throw new Error('Keyboard selection requires at least two matching results.')
    }

    await userEvent.click(trigger)

    const dialog = canvas.getByRole('dialog', { name: args.label })
    const input = canvas.getByRole('combobox', { name: args.label })

    await expect(input).toHaveFocus()

    await userEvent.type(input, query)

    await expect(input).toHaveValue(query)

    await canvas.findAllByRole('option')

    await userEvent.keyboard('{ArrowDown}')

    await expect(canvas.getByRole('option', { selected: true })).toHaveTextContent(result.title)

    await userEvent.keyboard('{Enter}')

    await expect(args.onSelect).toHaveBeenCalledWith(result)
    await expect(dialog).not.toBeVisible()
    await expect(trigger).toHaveFocus()
  },
}
