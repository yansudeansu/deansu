import { UiIcon, UiLogo, type UiLogoProps } from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'

interface LogoStoryArgs extends UiLogoProps {
  readonly showIcon?: boolean
}

const meta = {
  title: 'Molecules/Logo',
  component: UiLogo,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'A reusable wordmark with an optional decorative icon slot. Navigation behavior is supplied by the containing element.',
      },
    },
  },
  args: {
    name: 'Deansu',
    showIcon: false,
  },
  argTypes: {
    name: {
      control: 'text',
      description: 'Visible brand name.',
    },
    showIcon: {
      control: 'boolean',
      description: 'Supply an example icon through the icon slot.',
      table: {
        category: 'Story',
      },
    },
  },
  render: (args) => ({
    components: { UiIcon, UiLogo },
    setup: () => ({ args }),
    template: `
      <ui-logo :name="args.name">
        <template v-if="args.showIcon" #icon>
          <ui-icon name="search" size="lg" />
        </template>
      </ui-logo>
    `,
  }),
} satisfies Meta<LogoStoryArgs>

export default meta

type Story = StoryObj<typeof meta>

export const Wordmark: Story = {}

export const WithIcon: Story = {
  args: {
    name: 'Style Explorer',
    showIcon: true,
  },
}
