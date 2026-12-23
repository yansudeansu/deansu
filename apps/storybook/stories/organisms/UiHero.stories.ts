import { UiCodeBlock, UiHero, UiLink, type UiHeroProps } from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'

interface HeroStoryArgs extends UiHeroProps {
  readonly showActions?: boolean
  readonly showPreview?: boolean
  readonly customDescription?: boolean
  readonly previewSource?: string
}

const meta = {
  title: 'Organisms/Hero',
  component: UiHero,
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'A responsive introductory section with a display heading, optional description, actions and a preview area.',
      },
    },
  },
  args: {
    title: 'Understand your CSS.',
    description:
      'Cross-framework CSS intelligence for developers. Trace declarations to their source, understand style relationships and investigate potential conflicts across your project.',
    showActions: false,
    showPreview: false,
    customDescription: false,
    previewSource: '.button {\n  color: var(--deansu-color-primary);\n}',
  },
  argTypes: {
    title: {
      control: 'text',
    },
    description: {
      control: 'text',
    },
    showActions: {
      control: 'boolean',
      description: 'Provide example content through the actions slot.',
      table: {
        category: 'Story',
      },
    },
    showPreview: {
      control: 'boolean',
      description: 'Provide example content through the preview slot.',
      table: {
        category: 'Story',
      },
    },
    customDescription: {
      control: 'boolean',
      description: 'Replace the description property with the description slot.',
      table: {
        category: 'Story',
      },
    },
    previewSource: {
      control: 'text',
      description: 'Source code displayed in the example preview.',
      table: {
        category: 'Story',
      },
    },
  },
  render: (args) => ({
    components: { UiCodeBlock, UiHero, UiLink },
    setup: () => ({ args }),
    template: `
      <ui-hero :title="args.title" :description="args.description">
        <template v-if="args.customDescription" #description>
          Explore <strong>style relationships</strong> across your project.
        </template>

        <template v-if="args.showActions" #actions>
          <ui-link
            href="https://github.com/yansudeansu/deansu"
            variant="primary"
            target="_blank"
            rel="noopener noreferrer"
          >
            View on GitHub
          </ui-link>
        </template>

        <template v-if="args.showPreview" #preview>
          <ui-code-block :source="args.previewSource" filename="button.css" />
        </template>
      </ui-hero>
    `,
  }),
} satisfies Meta<HeroStoryArgs>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const TitleOnly: Story = {
  args: {
    description: '',
  },
}

export const WithActions: Story = {
  args: {
    showActions: true,
  },
}

export const WithPreview: Story = {
  args: {
    showActions: true,
    showPreview: true,
  },
}

export const CustomDescription: Story = {
  args: {
    customDescription: true,
  },
}
