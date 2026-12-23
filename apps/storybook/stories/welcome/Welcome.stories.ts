import type { Meta, StoryObj } from '@storybook/vue3-vite'
import WelcomePage from './WelcomePage.vue'

const meta = {
  title: 'Welcome',
  component: WelcomePage,
  tags: ['!autodocs'],
  parameters: {
    layout: 'fullscreen',
    controls: {
      disable: true,
    },
  },
} satisfies Meta<typeof WelcomePage>

export default meta

type Story = StoryObj<typeof meta>

export const Welcome: Story = {}
