import type { Meta, StoryObj } from '@storybook/vue3-vite'
import DimensionFoundations from './DimensionFoundations.vue'

const meta = {
  title: 'Foundations/Dimensions',
  component: DimensionFoundations,
  tags: ['!autodocs'],
  parameters: {
    controls: {
      disable: true,
    },
  },
} satisfies Meta<typeof DimensionFoundations>

export default meta

type Story = StoryObj<typeof meta>

export const Spacing: Story = {
  args: {
    kind: 'spacing',
  },
}

export const Sizing: Story = {
  args: {
    kind: 'sizing',
  },
}

export const Layout: Story = {
  args: {
    kind: 'layout',
  },
}
