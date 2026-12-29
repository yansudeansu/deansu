<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import UiTreeBranch from './UiTreeBranch.vue'
import type { UiTreeNode, UiTreeProps } from './types.js'

const props = defineProps<UiTreeProps>()

const emit = defineEmits<{
  'update:modelValue': [id: string]
  'update:expanded': [ids: readonly string[]]
}>()

const tree = useTemplateRef<HTMLElement>('tree')
const focused = ref<string | null>(null)

interface VisibleNode {
  readonly node: UiTreeNode
  readonly parent: string | null
}

const visibleNodes = computed(() => {
  const result: VisibleNode[] = []

  function visit(nodes: readonly UiTreeNode[], parent: string | null): void {
    for (const node of nodes) {
      result.push({ node, parent })

      if (node.children !== undefined && props.expanded.includes(node.id)) {
        visit(node.children, node.id)
      }
    }
  }

  visit(props.nodes, null)
  return result
})

watch(
  visibleNodes,
  async (nodes) => {
    if (nodes.some(({ node }) => node.id === focused.value)) {
      return
    }

    const previous = document.activeElement
    const restoreFocus =
      previous instanceof HTMLElement &&
      previous.getAttribute('role') === 'treeitem' &&
      tree.value?.contains(previous) === true

    focused.value =
      nodes.find(({ node }) => node.id === props.modelValue)?.node.id ?? nodes[0]?.node.id ?? null

    if (!restoreFocus || focused.value === null) {
      return
    }

    await nextTick()

    if (previous.isConnected || document.activeElement !== document.body) {
      return
    }

    const replacement = Array.from(
      tree.value?.querySelectorAll<HTMLElement>('[role="treeitem"]') ?? [],
    ).find((item) => item.dataset.nodeId === focused.value)

    replacement?.focus()
  },
  { immediate: true },
)

function focusNode(id: string): void {
  focused.value = id

  void nextTick(() => {
    const element = Array.from(
      tree.value?.querySelectorAll<HTMLElement>('[role="treeitem"]') ?? [],
    ).find((item) => item.dataset.nodeId === id)

    element?.focus()
  })
}

function toggleNode(id: string): void {
  emit(
    'update:expanded',
    props.expanded.includes(id)
      ? props.expanded.filter((value) => value !== id)
      : [...props.expanded, id],
  )
}

function activate(node: UiTreeNode): void {
  focusNode(node.id)
  emit('update:modelValue', node.id)
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
    return
  }

  const nodes = visibleNodes.value
  const index = nodes.findIndex(({ node }) => node.id === focused.value)
  const current = nodes[index]

  if (!current) {
    return
  }

  const { node, parent } = current
  let destination: string | undefined

  switch (event.key) {
    case 'ArrowDown':
      destination = nodes[index + 1]?.node.id
      break
    case 'ArrowUp':
      destination = nodes[index - 1]?.node.id
      break
    case 'Home':
      destination = nodes[0]?.node.id
      break
    case 'End':
      destination = nodes.at(-1)?.node.id
      break
    case 'ArrowRight':
      if (node.children !== undefined) {
        if (props.expanded.includes(node.id)) {
          destination = node.children[0]?.id
        } else {
          toggleNode(node.id)
        }
      }
      break
    case 'ArrowLeft':
      if (node.children !== undefined && props.expanded.includes(node.id)) {
        toggleNode(node.id)
      } else {
        destination = parent ?? undefined
      }
      break
    case 'Enter':
      activate(node)
      break
    case ' ':
      emit('update:modelValue', node.id)
      break
    default:
      return
  }

  event.preventDefault()

  if (destination !== undefined) {
    focusNode(destination)
  }
}
</script>

<template>
  <ul ref="tree" class="ui-tree" role="tree" :aria-label="label" @keydown="handleKeydown">
    <ui-tree-branch
      :nodes="nodes"
      :selected="modelValue"
      :expanded="expanded"
      :focused="focused"
      @activate="activate"
      @toggle="toggleNode"
      @focus-node="focused = $event"
    />
  </ul>
</template>

<style scoped>
@layer deansu.components {
  .ui-tree {
    min-width: 0;
    margin: 0;
    padding: var(--deansu-space-4);
    list-style: none;
  }
}
</style>
