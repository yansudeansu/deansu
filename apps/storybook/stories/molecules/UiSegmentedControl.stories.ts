import {
  UiSegmentedControl,
  type UiSegmentedControlOption,
  type UiSegmentedControlProps,
} from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { useArgs } from 'storybook/preview-api'
import { expect, fn } from 'storybook/test'
import { ref, watch } from 'vue'

interface SegmentedControlStoryArgs extends UiSegmentedControlProps<string> {
  readonly 'onUpdate:modelValue'?: (value: string) => void
}

const filterOptions: readonly UiSegmentedControlOption[] = [
  { value: 'all', label: 'All' },
  { value: 'classes', label: 'Classes' },
  { value: 'properties', label: 'Custom properties' },
]

const appearanceOptions: readonly UiSegmentedControlOption[] = [
  { value: 'light', label: 'Light', icon: 'sun' },
  { value: 'system', label: 'System', icon: 'monitor' },
  { value: 'dark', label: 'Dark', icon: 'moon' },
]

const meta = {
  title: 'Molecules/Segmented Control',
  component: UiSegmentedControl<string>,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'A single-selection control built on native radio inputs. Options support text, icons or both, with accessible labels and native keyboard navigation.',
      },
    },
  },
  args: {
    modelValue: 'all',
    options: filterOptions,
    label: 'Relationship type',
    iconOnly: false,
    disabled: false,
    'onUpdate:modelValue': fn(),
  },
  argTypes: {
    modelValue: {
      control: 'text',
      description: 'Selected value. Must match the value of an available option.',
    },
    options: {
      control: 'object',
      description: 'Available options, each containing a value, label and optional icon.',
    },
    label: {
      control: 'text',
      description: 'Accessible name of the radio group.',
    },
    iconOnly: {
      control: 'boolean',
      description: 'Hide visible labels for options that provide an icon.',
    },
    disabled: {
      control: 'boolean',
    },
    'onUpdate:modelValue': {
      control: false,
    },
  },
  render: (args) => {
    const [, updateArgs] = useArgs<SegmentedControlStoryArgs>()

    return {
      components: { UiSegmentedControl },
      setup() {
        const selection = ref(args.modelValue)

        watch(
          () => args.modelValue,
          (value) => {
            selection.value = value
          },
        )

        function updateValue(value: string): void {
          selection.value = value
          updateArgs({ modelValue: value })
          args['onUpdate:modelValue']?.(value)
        }

        return { args, selection, updateValue }
      },
      template: `
        <ui-segmented-control
          :model-value="selection"
          :options="args.options"
          :label="args.label"
          :icon-only="args.iconOnly"
          :disabled="args.disabled"
          @update:model-value="updateValue"
        />
      `,
    }
  },
} satisfies Meta<SegmentedControlStoryArgs>

export default meta

type Story = StoryObj<typeof meta>

export const Text: Story = {}

export const WithIcons: Story = {
  args: {
    modelValue: 'system',
    options: appearanceOptions,
    label: 'Appearance',
  },
}

export const IconOnly: Story = {
  args: {
    modelValue: 'system',
    options: appearanceOptions,
    label: 'Appearance',
    iconOnly: true,
  },
}

export const MixedOptions: Story = {
  args: {
    modelValue: 'system',
    options: [
      { value: 'light', label: 'Light', icon: 'sun' },
      { value: 'system', label: 'System' },
      { value: 'dark', label: 'Dark', icon: 'moon' },
    ],
    label: 'Appearance',
    iconOnly: true,
  },
  parameters: {
    docs: {
      description: {
        story: 'Options without an icon retain their visible text label in icon-only mode.',
      },
    },
  },
}

export const Disabled: Story = {
  args: {
    disabled: true,
  },
}

export const KeyboardNavigation: Story = {
  tags: ['!autodocs'],
  play: async ({ canvas, userEvent, args }) => {
    const all = canvas.getByRole('radio', { name: 'All' })
    const classes = canvas.getByRole('radio', { name: 'Classes' })

    await expect(all).toBeChecked()
    await expect(classes).not.toBeChecked()

    all.focus()

    await expect(all).toHaveFocus()

    await userEvent.keyboard('{ArrowRight}')

    await expect(classes).toHaveFocus()
    await expect(classes).toBeChecked()
    await expect(all).not.toBeChecked()
    await expect(args['onUpdate:modelValue']).toHaveBeenLastCalledWith('classes')

    await userEvent.keyboard('{ArrowLeft}')

    await expect(all).toHaveFocus()
    await expect(all).toBeChecked()
    await expect(classes).not.toBeChecked()
    await expect(args['onUpdate:modelValue']).toHaveBeenLastCalledWith('all')
  },
}
