import { UiCollapsible, UiText, type UiCollapsibleProps } from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor } from 'storybook/test'

interface CollapsibleStoryArgs extends UiCollapsibleProps {
  readonly content: string
  readonly meta: string
}

const meta = {
  title: 'Molecules/Collapsible',
  component: UiCollapsible,
  parameters: {
    docs: {
      description: {
        component:
          'A reusable disclosure component with native keyboard interaction, controlled or uncontrolled expansion, optional metadata and configurable presentation.',
      },
    },
  },
  args: {
    summary: 'Project access',
    content: 'Only project members can view draft changes.',
    meta: '',
    open: false,
    variant: 'default',
    indicatorPosition: 'start',
  },
  argTypes: {
    summary: { control: 'text' },
    content: { control: 'text' },
    meta: { control: 'text' },
    open: { control: 'boolean' },
    variant: {
      control: 'select',
      options: ['default', 'compact'],
    },
    indicatorPosition: {
      control: 'select',
      options: ['start', 'end'],
    },
  },
  render: (args) => ({
    components: { UiCollapsible, UiText },
    setup: () => ({ args }),
    template: `
      <ui-collapsible
        :summary="args.summary"
        :open="args.open"
        :variant="args.variant"
        :indicator-position="args.indicatorPosition"
      >
        <template v-if="args.meta" #meta>
          {{ args.meta }}
        </template>

        <ui-text tone="secondary">
          {{ args.content }}
        </ui-text>
      </ui-collapsible>
    `,
  }),
} satisfies Meta<CollapsibleStoryArgs>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Expanded: Story = {
  args: {
    open: true,
  },
}

export const WithMetadata: Story = {
  args: {
    meta: '3 members',
    open: true,
  },
}

export const Compact: Story = {
  args: {
    summary: '@deansu/core',
    content: 'Programmatic analysis',
    variant: 'compact',
    indicatorPosition: 'end',
    open: true,
  },
}

export const LongSummary: Story = {
  args: {
    summary: 'Permissions for collaborators outside the project workspace',
    meta: 'Read only',
  },
}

export const PointerInteraction: Story = {
  play: async ({ canvas, userEvent }) => {
    const summary = canvas.getByText('Project access').closest('summary')

    if (!summary) {
      throw new Error('Missing disclosure summary.')
    }

    const content = canvas.getByText('Only project members can view draft changes.')

    await waitFor(async () => {
      await expect(content).not.toBeVisible()
    })

    await userEvent.click(summary)
    await waitFor(async () => {
      await expect(content).toBeVisible()
    })

    await userEvent.click(summary)
    await waitFor(async () => {
      await expect(content).not.toBeVisible()
    })
  },
}

// Native keyboard activation is covered in UiCollapsible.browser.test.ts.
