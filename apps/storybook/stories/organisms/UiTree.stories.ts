import { UiTree, type UiTreeNode, type UiTreeProps } from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import { ref } from 'vue'

const files: readonly UiTreeNode[] = [
  {
    id: 'src',
    label: 'src',
    icon: 'folder',
    expandedIcon: 'folder-open',
    children: [
      { id: 'app', label: 'App.vue', icon: 'file' },
      { id: 'card', label: 'Card.vue', icon: 'file' },
    ],
  },
  {
    id: 'styles',
    label: 'styles',
    icon: 'folder',
    expandedIcon: 'folder-open',
    children: [
      { id: 'tokens', label: 'tokens.css', icon: 'file' },
      { id: 'global', label: 'global.css', icon: 'file' },
    ],
  },
]

const elements: readonly UiTreeNode[] = [
  {
    id: 'article',
    label: 'article.card',
    children: [
      { id: 'title', label: 'h2.card-title' },
      {
        id: 'content',
        label: 'div.card-content',
        children: [{ id: 'paragraph', label: 'p' }],
      },
    ],
  },
]

const meta = {
  title: 'Organisms/Tree',
  component: UiTree,
  args: {
    nodes: files,
    modelValue: 'card',
    expanded: ['src', 'styles'],
    label: 'Files',
  },
  render: (args) => ({
    components: { UiTree },
    setup() {
      const selected = ref(args.modelValue)
      const expanded = ref(args.expanded)

      return { args, selected, expanded }
    },
    template: `
      <ui-tree
        v-model="selected"
        v-model:expanded="expanded"
        :nodes="args.nodes"
        :label="args.label"
      />
    `,
  }),
} satisfies Meta<UiTreeProps>

export default meta

type Story = StoryObj<typeof meta>

export const FileHierarchy: Story = {}

export const ElementHierarchy: Story = {
  args: {
    nodes: elements,
    modelValue: 'article',
    expanded: ['article', 'content'],
    label: 'Elements',
  },
}

export const Collapsed: Story = {
  args: { expanded: [], modelValue: null },
}

export const Empty: Story = {
  args: { nodes: [], expanded: [], modelValue: null },
}

export const KeyboardNavigation: Story = {
  args: {
    ...ElementHierarchy.args,
  },
  play: async ({ canvas, userEvent }) => {
    const article = canvas.getByRole('treeitem', {
      name: 'article.card',
    })

    article.focus()
    await userEvent.keyboard('{ArrowRight}')

    const title = canvas.getByRole('treeitem', {
      name: 'h2.card-title',
    })

    await expect(title).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await expect(title).toHaveAttribute('aria-selected', 'true')

    await userEvent.keyboard('{ArrowLeft}')
    await expect(article).toHaveFocus()

    await userEvent.keyboard('{ArrowLeft}')
    await expect(article).toHaveAttribute('aria-expanded', 'false')
  },
}
