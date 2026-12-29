import { UiSourceLocation } from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'

const meta = {
  title: 'Molecules/Source Location',
  component: UiSourceLocation,
  args: {
    label: 'Card.vue:13:3',
    disabled: false,
    readOnly: false,
    onNavigate: fn(),
  },
} satisfies Meta<typeof UiSourceLocation>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Stylesheet: Story = {
  args: {
    label: 'styles/global.css:4:1',
  },
}

export const LongPath: Story = {
  args: {
    label: 'src/components/shared/cards/Card.vue:128:16',
  },
}

export const Disabled: Story = {
  args: {
    disabled: true,
  },
}

export const ReadOnly: Story = {
  args: {
    readOnly: true,
  },
}

export const KeyboardNavigation: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.tab()

    await expect(canvas.getByRole('button', { name: 'Card.vue:13:3' })).toHaveFocus()

    await userEvent.keyboard('{Enter}')
    await expect(args.onNavigate).toHaveBeenCalled()
  },
}
