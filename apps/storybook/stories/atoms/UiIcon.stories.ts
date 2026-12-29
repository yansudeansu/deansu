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
      options: [
        'sun',
        'monitor',
        'moon',
        'search',
        'close',
        'file',
        'folder',
        'folder-open',
        'file-plus',
        'folder-plus',
        'edit',
        'trash',
        'circle-x',
        'alert-triangle',
        'info',
        'lightbulb',
      ],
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

export const File: Story = {
  args: {
    name: 'file',
  },
}

export const Folder: Story = {
  args: {
    name: 'folder',
  },
}

export const FolderOpen: Story = {
  args: {
    name: 'folder-open',
  },
}

export const FilePlus: Story = {
  args: {
    name: 'file-plus',
  },
}

export const FolderPlus: Story = {
  args: {
    name: 'folder-plus',
  },
}

export const Edit: Story = {
  args: {
    name: 'edit',
  },
}

export const Trash: Story = {
  args: {
    name: 'trash',
  },
}

export const Error: Story = {
  args: {
    name: 'circle-x',
  },
}

export const Warning: Story = {
  args: {
    name: 'alert-triangle',
  },
}

export const Information: Story = {
  args: {
    name: 'info',
  },
}

export const Hint: Story = {
  args: {
    name: 'lightbulb',
  },
}
