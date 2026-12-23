import { UiLink, type UiLinkProps } from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'

interface LinkStoryArgs extends UiLinkProps {
  readonly content?: string
}

const meta = {
  title: 'Atoms/Link',
  component: UiLink,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'A native anchor for navigation, available as a text link or a prominent primary link. Use a button instead when triggering an action.',
      },
    },
  },
  args: {
    content: 'View on GitHub',
    href: 'https://github.com/yansudeansu/deansu',
    variant: 'text',
  },
  argTypes: {
    content: {
      control: 'text',
      description: 'Content of the default slot.',
      table: {
        category: 'Story',
      },
    },
    href: {
      control: 'text',
    },
    variant: {
      control: 'inline-radio',
      options: ['text', 'primary'],
    },
  },
  render: (args) => ({
    components: { UiLink },
    setup: () => ({ args }),
    template: `
      <ui-link
        :href="args.href"
        :variant="args.variant"
        target="_blank"
        rel="noopener noreferrer"
      >
        {{ args.content }}
      </ui-link>
    `,
  }),
} satisfies Meta<LinkStoryArgs>

export default meta

type Story = StoryObj<typeof meta>

export const Text: Story = {}

export const Primary: Story = {
  args: {
    variant: 'primary',
  },
}
