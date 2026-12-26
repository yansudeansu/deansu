import { UiDetails, UiText } from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'

interface DetailsStoryArgs {
  readonly label: string
  readonly meta: string
  readonly content: string
  readonly initiallyOpen: boolean
}

const meta = {
  title: 'Molecules/Details',
  component: UiDetails,
  parameters: {
    docs: {
      description: {
        component:
          'An expandable section with a summary, optional metadata and supporting content. Uses native disclosure semantics and keyboard interaction.',
      },
    },
  },
  args: {
    label: 'Project access',
    meta: '',
    content: 'Only project members can view draft changes.',
    initiallyOpen: false,
  },
  argTypes: {
    label: { control: 'text' },
    meta: { control: 'text' },
    content: { control: 'text' },
    initiallyOpen: { control: 'boolean' },
  },
  render: (args) => ({
    components: { UiDetails, UiText },
    setup: () => ({ args }),
    template: `
      <ui-details :open="args.initiallyOpen" :summary="args.label">

        <template v-if="args.meta" #meta>
          {{ args.meta }}
        </template>

        <ui-text tone="secondary">
          {{ args.content }}
        </ui-text>
      </ui-details>
    `,
  }),
} satisfies Meta<DetailsStoryArgs>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const WithMetadata: Story = {
  args: {
    meta: '3 members',
    initiallyOpen: true,
  },
}

export const LongLabel: Story = {
  args: {
    label: 'Permissions for collaborators outside the project workspace',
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

    await expect(content).not.toBeVisible()

    await userEvent.click(summary)

    await expect(content).toBeVisible()

    await userEvent.click(summary)

    await expect(content).not.toBeVisible()
  },
}
