import { UiIconButton, type UiIconButtonProps } from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { fn } from 'storybook/test'

interface IconButtonStoryArgs extends UiIconButtonProps {
  readonly onClick?: (event: MouseEvent) => void
}

const meta = {
  title: 'Atoms/Icon Button',
  component: UiIconButton,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'An icon-only button with a required accessible name and a tooltip displayed on hover or keyboard focus.',
      },
    },
  },
  args: {
    icon: 'search',
    label: 'Search documentation',
    variant: 'ghost',
    size: 'md',
    type: 'button',
    disabled: false,
    tooltipPlacement: 'bottom',
    onClick: fn(),
  },
  argTypes: {
    icon: {
      control: 'select',
      options: ['sun', 'monitor', 'moon', 'search', 'close'],
    },
    label: {
      control: 'text',
      description: 'Accessible name and tooltip content.',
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
    tooltipPlacement: {
      control: 'inline-radio',
      options: ['top', 'bottom'],
      description: 'Placement of the tooltip relative to the button.',
    },
    onClick: {
      control: false,
    },
  },
} satisfies Meta<IconButtonStoryArgs>

export default meta

type Story = StoryObj<typeof meta>

export const Ghost: Story = {}

export const Primary: Story = {
  args: {
    variant: 'primary',
  },
}

export const Secondary: Story = {
  args: {
    variant: 'secondary',
    icon: 'sun',
    label: 'Switch to light theme',
  },
}

export const Outline: Story = {
  args: {
    variant: 'outline',
    icon: 'monitor',
    label: 'Use system theme',
  },
}

export const Danger: Story = {
  args: {
    variant: 'danger',
    icon: 'close',
    label: 'Remove filter',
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
