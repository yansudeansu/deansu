import { UiIcon, type UiIconProps } from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'

const meta = {
  title: 'Atoms/Icon',
  component: UiIcon,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'A decorative SVG icon that inherits the current text color. Interactive icons must receive an accessible name from their containing control.',
      },
    },
  },
  args: {
    name: 'search',
    size: 'md',
  },
  argTypes: {
    name: {
      control: 'select',
      options: ['sun', 'monitor', 'moon', 'search', 'close'],
    },
    size: {
      control: 'inline-radio',
      options: ['sm', 'md', 'lg'],
    },
  },
} satisfies Meta<UiIconProps>

export default meta

type Story = StoryObj<typeof meta>

export const Search: Story = {}

export const Sun: Story = {
  args: {
    name: 'sun',
  },
}

export const Monitor: Story = {
  args: {
    name: 'monitor',
  },
}

export const Moon: Story = {
  args: {
    name: 'moon',
  },
}

export const Close: Story = {
  args: {
    name: 'close',
  },
}

export const Small: Story = {
  args: {
    size: 'sm',
  },
}

export const Large: Story = {
  args: {
    size: 'lg',
  },
}
