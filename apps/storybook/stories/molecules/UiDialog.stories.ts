import { UiButton, UiDialog } from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor } from 'storybook/test'
import { ref } from 'vue'

const meta = {
  title: 'Molecules/Dialog',
  component: UiDialog,
  args: {
    open: false,
    heading: 'Discard changes?',
    description: 'Unsaved changes will be lost.',
  },
  argTypes: {
    open: { control: false },
  },
  render: (args) => ({
    components: { UiButton, UiDialog },
    setup: () => ({ args, open: ref(args.open) }),
    template: `
      <div>
        <ui-button @click="open = true">
          Open dialog
        </ui-button>

        <ui-dialog
          v-model:open="open"
          :heading="args.heading"
          :description="args.description"
        >
          <template #actions>
            <ui-button variant="secondary" @click="open = false">
              Cancel
            </ui-button>

            <ui-button @click="open = false">
              Discard
            </ui-button>
          </template>
        </ui-dialog>
      </div>
    `,
  }),
} satisfies Meta<typeof UiDialog>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {
  args: { open: true },
}

export const Keyboard: Story = {
  play: async ({ canvas, userEvent }) => {
    const trigger = canvas.getByRole('button', { name: 'Open dialog' })

    trigger.focus()

    await userEvent.keyboard('{Enter}')

    const dialog = await canvas.findByRole('dialog', {
      name: 'Discard changes?',
    })

    await expect(dialog).toHaveAccessibleDescription('Unsaved changes will be lost.')

    await expect(canvas.getByRole('button', { name: 'Cancel' })).toHaveFocus()

    await userEvent.keyboard('{Enter}')

    await waitFor(() => expect(dialog).not.toBeVisible())

    await expect(trigger).toHaveFocus()
  },
}
