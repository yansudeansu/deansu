import { UiBadge, type UiBadgeProps } from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'

interface BadgeStoryArgs extends UiBadgeProps {
  readonly content?: string
}

const meta = {
  title: 'Atoms/Badge',
  component: UiBadge,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component: 'A compact visual indicator for categories, statuses and technical identifiers.',
      },
    },
  },
  args: {
    content: 'CSS',
    variant: 'neutral',
    monospace: false,
  },
  argTypes: {
    content: {
      control: 'text',
      description: 'Content of the default slot.',
      table: {
        category: 'Story',
      },
    },
    variant: {
      control: 'select',
      options: ['neutral', 'primary', 'secondary', 'success', 'info', 'warning', 'error'],
    },
    monospace: {
      control: 'boolean',
    },
  },
  render: (args) => ({
    components: { UiBadge },
    setup: () => ({ args }),
    template: `
      <ui-badge :variant="args.variant" :monospace="args.monospace">
        {{ args.content }}
      </ui-badge>
    `,
  }),
} satisfies Meta<BadgeStoryArgs>

export default meta

type Story = StoryObj<BadgeStoryArgs>

export const Neutral: Story = {}

export const Primary: Story = {
  args: {
    variant: 'primary',
    content: 'Class',
  },
}

export const Secondary: Story = {
  args: {
    variant: 'secondary',
    content: 'HTML',
  },
}

export const Success: Story = {
  args: {
    variant: 'success',
    content: 'Resolved',
  },
}

export const Info: Story = {
  args: {
    variant: 'info',
    content: 'Reference',
  },
}

export const Warning: Story = {
  args: {
    variant: 'warning',
    content: 'Potential conflict',
  },
}

export const Error: Story = {
  args: {
    variant: 'error',
    content: 'Unresolved',
  },
}

export const Monospace: Story = {
  args: {
    content: '.button',
    monospace: true,
  },
}
