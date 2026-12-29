import { UiTreeItem, type UiTreeItemProps } from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'

const meta = {
  title: 'Molecules/Tree Item',
  component: UiTreeItem,
  args: {
    label: 'Card.vue',
    icon: 'file',
    expandable: false,
    expanded: false,
    selected: false,
  },
} satisfies Meta<UiTreeItemProps>

export default meta

type Story = StoryObj<typeof meta>

export const Leaf: Story = {}

export const Expandable: Story = {
  args: {
    label: 'src',
    icon: 'folder',
    expandedIcon: 'folder-open',
    expandable: true,
  },
}

export const Expanded: Story = {
  args: {
    ...Expandable.args,
    expanded: true,
  },
}

export const Selected: Story = {
  args: { selected: true },
}

export const Element: Story = {
  args: {
    label: 'article.card',
    expandable: true,
    expanded: true,
    selected: true,
  },
}
