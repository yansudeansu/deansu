import type { Meta, StoryObj } from '@storybook/vue3-vite'
import TypographyFoundations from './TypographyFoundations.vue'

const meta = {
  title: 'Foundations/Typography',
  component: TypographyFoundations,
  tags: ['!autodocs'],
  parameters: {
    controls: {
      disable: true,
    },
  },
} satisfies Meta<typeof TypographyFoundations>

export default meta

type Story = StoryObj<typeof meta>

export const Scale: Story = {}
