import { UiHeading, type UiHeadingProps } from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'

interface HeadingStoryArgs extends UiHeadingProps {
  readonly content?: string
}

const meta = {
  title: 'Atoms/Heading',
  component: UiHeading,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'A semantic heading with six levels and a responsive display variant. Choose the level according to document hierarchy.',
      },
    },
  },
  args: {
    content: 'Understand your CSS.',
    level: 1,
    variant: 'default',
  },
  argTypes: {
    content: {
      control: 'text',
      description: 'Content of the default slot.',
      table: {
        category: 'Story',
      },
    },
    level: {
      control: 'inline-radio',
      options: [1, 2, 3, 4, 5, 6],
    },
    variant: {
      control: 'inline-radio',
      options: ['default', 'display'],
    },
  },
  render: (args) => ({
    components: { UiHeading },
    setup: () => ({ args }),
    template: `
      <ui-heading :level="args.level" :variant="args.variant">
        {{ args.content }}
      </ui-heading>
    `,
  }),
} satisfies Meta<HeadingStoryArgs>

export default meta

type Story = StoryObj<HeadingStoryArgs>

export const Heading1: Story = {
  args: {
    level: 1,
  },
}

export const Heading2: Story = {
  args: {
    level: 2,
  },
}

export const Heading3: Story = {
  args: {
    level: 3,
  },
}

export const Heading4: Story = {
  args: {
    level: 4,
  },
}

export const Heading5: Story = {
  args: {
    level: 5,
  },
}

export const Heading6: Story = {
  args: {
    level: 6,
  },
}

export const Display: Story = {
  args: {
    level: 1,
    variant: 'display',
  },
}
