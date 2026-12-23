import type { Meta, StoryObj } from '@storybook/vue3-vite'
import SurfaceFoundations from './SurfaceFoundations.vue'

const meta = {
  title: 'Foundations/Surfaces',
  component: SurfaceFoundations,
  tags: ['!autodocs'],
  parameters: {
    controls: {
      disable: true,
    },
  },
} satisfies Meta<typeof SurfaceFoundations>

export default meta

type Story = StoryObj<typeof meta>

export const Overview: Story = {}
