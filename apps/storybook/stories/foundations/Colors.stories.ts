import type { Meta, StoryObj } from '@storybook/vue3-vite'
import ColorFoundations from './ColorFoundations.vue'

const meta = {
  title: 'Foundations/Colors',
  component: ColorFoundations,
  tags: ['!autodocs'],
  parameters: {
    controls: {
      disable: true,
    },
  },
} satisfies Meta<typeof ColorFoundations>

export default meta

type Story = StoryObj<typeof meta>

export const Palette: Story = {
  args: {
    kind: 'palette',
  },
}

export const Semantic: Story = {
  args: {
    kind: 'semantic',
  },
}
