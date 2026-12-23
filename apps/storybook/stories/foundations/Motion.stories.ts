import type { Meta, StoryObj } from '@storybook/vue3-vite'
import MotionFoundations from './MotionFoundations.vue'

const meta = {
  title: 'Foundations/Motion',
  component: MotionFoundations,
  tags: ['!autodocs'],
  parameters: {
    controls: {
      disable: true,
    },
  },
} satisfies Meta<typeof MotionFoundations>

export default meta

type Story = StoryObj<typeof meta>

export const Overview: Story = {}
