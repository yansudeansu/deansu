import { UiButton, UiIcon, type UiButtonProps } from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { fn } from 'storybook/test'

interface ButtonStoryArgs extends UiButtonProps {
  readonly label?: string
  readonly onClick?: (event: MouseEvent) => void
}

const meta = {
  title: 'Atoms/Button',
  component: UiButton,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component: 'A native button for triggering actions.',
      },
    },
  },
  args: {
    label: 'Analyze styles',
    variant: 'primary',
    size: 'md',
    type: 'button',
    disabled: false,
    iconOnly: false,
    onClick: fn(),
  },
  argTypes: {
    label: {
      control: 'text',
      description: 'Button content or accessible name when using an icon.',
      table: {
        category: 'Story',
      },
    },
    variant: {
      control: 'select',
      options: ['primary', 'secondary', 'outline', 'ghost', 'danger'],
    },
    size: {
      control: 'inline-radio',
      options: ['sm', 'md', 'lg'],
    },
    type: {
      control: 'inline-radio',
      options: ['button', 'submit', 'reset'],
    },
    disabled: {
      control: 'boolean',
    },
    iconOnly: {
      control: 'boolean',
    },
    onClick: {
      control: false,
    },
  },
  render: (args) => ({
    components: { UiButton, UiIcon },
    setup: () => ({ args }),
    template: `
      <ui-button
        :variant="args.variant"
        :size="args.size"
        :type="args.type"
        :disabled="args.disabled"
        :icon-only="args.iconOnly"
        :aria-label="args.iconOnly ? args.label : undefined"
        @click="args.onClick"
      >
        <ui-icon v-if="args.iconOnly" name="search" />
        <template v-else>{{ args.label }}</template>
      </ui-button>
    `,
  }),
} satisfies Meta<ButtonStoryArgs>

export default meta

type Story = StoryObj<ButtonStoryArgs>

export const Primary: Story = {}

export const Secondary: Story = {
  args: {
    variant: 'secondary',
    label: 'Save changes',
  },
}

export const Outline: Story = {
  args: {
    variant: 'outline',
    label: 'View results',
  },
}

export const Ghost: Story = {
  args: {
    variant: 'ghost',
    label: 'Cancel',
  },
}

export const Danger: Story = {
  args: {
    variant: 'danger',
    label: 'Delete project',
  },
}

export const Small: Story = {
  args: {
    size: 'sm',
  },
}

export const Large: Story = {
  args: {
    size: 'lg',
  },
}

export const Disabled: Story = {
  args: {
    disabled: true,
  },
}

export const IconOnly: Story = {
  args: {
    variant: 'ghost',
    iconOnly: true,
    label: 'Search',
  },
}
