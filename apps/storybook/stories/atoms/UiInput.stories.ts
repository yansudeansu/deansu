import { UiInput, type UiInputProps } from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { useArgs } from 'storybook/preview-api'
import { fn } from 'storybook/test'

interface InputStoryArgs extends UiInputProps {
  readonly label?: string
  readonly placeholder?: string
  readonly 'onUpdate:modelValue'?: (value: string) => void
}

const meta = {
  title: 'Atoms/Input',
  component: UiInput,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'A native input with controlled value updates. Provide an accessible label through the surrounding form or accessibility attributes.',
      },
    },
  },
  args: {
    label: 'CSS selector',
    placeholder: '.button',
    modelValue: '',
    type: 'text',
    disabled: false,
    'onUpdate:modelValue': fn(),
  },
  argTypes: {
    label: {
      control: 'text',
      description: 'Accessible label supplied by the containing form.',
      table: {
        category: 'Story',
      },
    },
    placeholder: {
      control: 'text',
      description: 'Native input placeholder.',
      table: {
        category: 'Story',
      },
    },
    modelValue: {
      control: 'text',
    },
    type: {
      control: 'select',
      options: ['text', 'search', 'email', 'password', 'tel', 'url'],
    },
    disabled: {
      control: 'boolean',
    },
    'onUpdate:modelValue': {
      control: false,
    },
  },
  render: (args) => {
    const [, updateArgs] = useArgs<InputStoryArgs>()

    function updateValue(value: string): void {
      updateArgs({ modelValue: value })
      args['onUpdate:modelValue']?.(value)
    }

    return {
      components: { UiInput },
      setup: () => ({ args, updateValue }),
      template: `
        <label>
          <span>{{ args.label }}</span>
          <ui-input
            :model-value="args.modelValue"
            :type="args.type"
            :disabled="args.disabled"
            :placeholder="args.placeholder"
            @update:model-value="updateValue"
          />
        </label>
      `,
    }
  },
} satisfies Meta<InputStoryArgs>

export default meta

type Story = StoryObj<typeof meta>

export const Text: Story = {}

export const Filled: Story = {
  args: {
    modelValue: '.button',
  },
}

export const Search: Story = {
  args: {
    type: 'search',
    label: 'Search documentation',
    placeholder: 'Search docs',
  },
}

export const Email: Story = {
  args: {
    type: 'email',
    label: 'Email address',
    placeholder: 'name@example.com',
  },
}

export const Password: Story = {
  args: {
    type: 'password',
    label: 'Password',
    placeholder: 'Enter password',
  },
}

export const Telephone: Story = {
  args: {
    type: 'tel',
    label: 'Phone number',
    placeholder: '+46',
  },
}

export const URL: Story = {
  args: {
    type: 'url',
    label: 'Website',
    placeholder: 'https://deansu.jp',
  },
}

export const Disabled: Story = {
  args: {
    disabled: true,
    modelValue: '.button',
  },
}
