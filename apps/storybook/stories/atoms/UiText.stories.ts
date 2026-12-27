import { UiHeading, UiText, type UiTextProps } from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'

interface TextStoryArgs extends UiTextProps {
  readonly content?: string
}

const meta = {
  title: 'Atoms/Text',
  component: UiText,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'A paragraph or inline text element providing consistent typography and semantic color tones.',
      },
    },
  },
  args: {
    content: 'Discover relationships between styles across your project.',
    as: 'p',
    variant: 'body',
    tone: 'default',
  },
  argTypes: {
    content: {
      control: 'text',
      description: 'Content of the default slot.',
      table: {
        category: 'Story',
      },
    },
    as: {
      control: 'inline-radio',
      options: ['p', 'span'],
    },
    variant: {
      control: 'select',
      options: ['body', 'lead', 'label', 'caption', 'code', 'inherit'],
    },
    tone: {
      control: 'inline-radio',
      options: ['default', 'secondary', 'muted'],
    },
  },
  render: (args) => ({
    components: { UiText },
    setup: () => ({ args }),
    template: `
      <ui-text :as="args.as" :variant="args.variant" :tone="args.tone">
        {{ args.content }}
      </ui-text>
    `,
  }),
} satisfies Meta<TextStoryArgs>

export default meta

type Story = StoryObj<TextStoryArgs>

export const Body: Story = {}

export const Lead: Story = {
  args: {
    variant: 'lead',
    content: 'Understand how styles connect across your project.',
  },
}

export const Label: Story = {
  args: {
    variant: 'label',
    content: 'Source document',
  },
}

export const Caption: Story = {
  args: {
    variant: 'caption',
    content: 'Last analyzed just now.',
  },
}

export const Code: Story = {
  args: {
    variant: 'code',
    content: 'var(--deansu-color-primary)',
  },
}

export const Secondary: Story = {
  args: {
    tone: 'secondary',
  },
}

export const Muted: Story = {
  args: {
    tone: 'muted',
  },
}

export const Inline: Story = {
  args: {
    as: 'span',
    content: 'Inline text',
  },
}

export const Inherited: Story = {
  args: {
    as: 'span',
    variant: 'inherit',
    content: 'Inherited heading typography',
  },
  render: (args) => ({
    components: { UiHeading, UiText },
    setup: () => ({ args }),
    template: `
      <ui-heading :level="2">
        <ui-text :as="args.as" :variant="args.variant" :tone="args.tone">
          {{ args.content }}
        </ui-text>
      </ui-heading>
    `,
  }),
}
