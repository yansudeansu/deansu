import {
  UiButton,
  UiDialog,
  UiFileExplorer,
  UiInput,
  UiText,
  type UiFileExplorerProps,
  type UiFileTreeNode,
} from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { computed, ref } from 'vue'

type Operation = 'file' | 'folder' | 'rename' | 'remove'

function findNode(nodes: readonly UiFileTreeNode[], id: string | null): UiFileTreeNode | undefined {
  for (const node of nodes) {
    if (node.id === id) {
      return node
    }

    if (node.kind === 'folder') {
      const result = findNode(node.children, id)

      if (result) {
        return result
      }
    }
  }

  return undefined
}

function updateNode(
  nodes: readonly UiFileTreeNode[],
  id: string,
  update: (node: UiFileTreeNode) => UiFileTreeNode | null,
): readonly UiFileTreeNode[] {
  return nodes.flatMap((node) => {
    if (node.id === id) {
      const result = update(node)
      return result ? [result] : []
    }

    return node.kind === 'folder'
      ? [{ ...node, children: updateNode(node.children, id, update) }]
      : [node]
  })
}

function siblingsOf(
  nodes: readonly UiFileTreeNode[],
  id: string,
): readonly UiFileTreeNode[] | undefined {
  if (nodes.some((node) => node.id === id)) {
    return nodes
  }

  for (const node of nodes) {
    if (node.kind === 'folder') {
      const result = siblingsOf(node.children, id)

      if (result) {
        return result
      }
    }
  }

  return undefined
}

const meta = {
  title: 'Organisms/File Explorer',
  component: UiFileExplorer,
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'A controlled file explorer with hierarchical navigation and file management requests. Workspace mutations belong to the consumer.',
      },
    },
  },
  args: {
    label: 'Files',
    level: 2,
    modelValue: 'app',
    expanded: ['src', 'styles'],
    nodes: [
      {
        id: 'src',
        label: 'src',
        kind: 'folder',
        children: [
          { id: 'app', label: 'App.vue', kind: 'file' },
          { id: 'button', label: 'Button.vue', kind: 'file' },
        ],
      },
      {
        id: 'styles',
        label: 'styles',
        kind: 'folder',
        children: [
          { id: 'tokens', label: 'tokens.css', kind: 'file' },
          { id: 'global', label: 'global.css', kind: 'file' },
        ],
      },
    ],
  },
  render: (args) => ({
    components: { UiFileExplorer, UiDialog, UiInput, UiButton, UiText },
    setup() {
      const nodes = ref<readonly UiFileTreeNode[]>(args.nodes)
      const selected = ref(args.modelValue)
      const expanded = ref(args.expanded)
      const open = ref(false)
      const operation = ref<Operation>('file')
      const target = ref<string | null>(null)
      const name = ref('')
      let nextId = 1

      const heading = computed(() => {
        switch (operation.value) {
          case 'file':
            return 'New file'
          case 'folder':
            return 'New folder'
          case 'rename':
            return 'Rename item'
          case 'remove':
            return 'Delete item?'
        }
      })

      const description = computed(() => {
        if (operation.value === 'remove') {
          return 'The selected item and any nested files will be removed.'
        }

        return 'Enter a name for the item.'
      })

      const error = computed(() => {
        if (operation.value === 'remove') {
          return ''
        }

        const value = name.value.trim()

        if (!value) {
          return 'Enter a name.'
        }

        if (value === '.' || value === '..' || /[/\\\\]/.test(value)) {
          return 'Enter a single file or folder name.'
        }

        const parent = findNode(nodes.value, target.value)
        const siblings =
          operation.value === 'rename' && target.value !== null
            ? (siblingsOf(nodes.value, target.value) ?? [])
            : parent?.kind === 'folder'
              ? parent.children
              : nodes.value

        const duplicate = siblings.some(
          (node) =>
            node.label.toLowerCase() === value.toLowerCase() &&
            !(operation.value === 'rename' && node.id === target.value),
        )

        return duplicate ? 'An item with this name already exists.' : ''
      })

      function begin(action: Operation, id: string | null): void {
        operation.value = action
        target.value = id
        name.value = action === 'rename' ? (findNode(nodes.value, id)?.label ?? '') : ''
        open.value = true
      }

      function confirm(): void {
        if (error.value) {
          return
        }

        const id = target.value

        switch (operation.value) {
          case 'remove':
            if (id !== null) {
              nodes.value = updateNode(nodes.value, id, () => null)
              selected.value = null
              expanded.value = expanded.value.filter(
                (value) => findNode(nodes.value, value)?.kind === 'folder',
              )
            }
            break

          case 'rename':
            if (id !== null) {
              nodes.value = updateNode(nodes.value, id, (node) => ({
                ...node,
                label: name.value.trim(),
              }))
            }
            break

          case 'file':
          case 'folder': {
            const newId = `story-item-${nextId}`
            nextId += 1

            const node: UiFileTreeNode =
              operation.value === 'folder'
                ? { id: newId, label: name.value.trim(), kind: 'folder', children: [] }
                : { id: newId, label: name.value.trim(), kind: 'file' }

            if (id === null) {
              nodes.value = [...nodes.value, node]
            } else {
              nodes.value = updateNode(nodes.value, id, (parent) =>
                parent.kind === 'folder'
                  ? { ...parent, children: [...parent.children, node] }
                  : parent,
              )

              if (!expanded.value.includes(id)) {
                expanded.value = [...expanded.value, id]
              }
            }

            selected.value = newId
            break
          }
        }

        open.value = false
      }

      return {
        args,
        nodes,
        selected,
        expanded,
        open,
        operation,
        name,
        heading,
        description,
        error,
        begin,
        confirm,
      }
    },
    template: `
      <ui-file-explorer
        v-model="selected"
        v-model:expanded="expanded"
        :nodes="nodes"
        :label="args.label"
        :level="args.level"
        @create-file="begin('file', $event)"
        @create-folder="begin('folder', $event)"
        @rename="begin('rename', $event)"
        @remove="begin('remove', $event)"
      />

      <ui-dialog
        v-model:open="open"
        :heading="heading"
        :description="description"
      >
        <template v-if="operation !== 'remove'">
          <ui-input
            v-model="name"
            aria-label="Item name"
            @keydown.enter.prevent="confirm"
          />
          <ui-text v-if="name && error" variant="caption" role="status">
            {{ error }}
          </ui-text>
        </template>

        <template #actions>
          <ui-button variant="secondary" @click="open = false">
            Cancel
          </ui-button>
          <ui-button
            :variant="operation === 'remove' ? 'danger' : 'primary'"
            :disabled="Boolean(error)"
            @click="confirm"
          >
            {{ operation === 'remove' ? 'Delete' : 'Save' }}
          </ui-button>
        </template>
      </ui-dialog>
    `,
  }),
} satisfies Meta<UiFileExplorerProps>

export default meta

type Story = StoryObj<UiFileExplorerProps>

export const Default: Story = {}

export const Empty: Story = {
  args: {
    nodes: [],
    expanded: [],
    modelValue: null,
  },
}

export const Interactive: Story = {
  args: {
    modelValue: null,
  },
}
