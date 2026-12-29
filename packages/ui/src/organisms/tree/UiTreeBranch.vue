<script setup lang="ts">
import { useId } from 'vue'
import UiTreeItem from '../../molecules/tree-item/UiTreeItem.vue'
import type { UiTreeNode } from './types.js'

defineProps<{
  readonly nodes: readonly UiTreeNode[]
  readonly selected: string | null
  readonly expanded: readonly string[]
  readonly focused: string | null
}>()

const branchId = useId()

const emit = defineEmits<{
  activate: [node: UiTreeNode]
  toggle: [id: string]
  'focus-node': [id: string]
}>()
</script>

<template>
  <li v-for="node in nodes" :key="node.id" role="none">
    <ui-tree-item
      class="ui-tree-branch__node"
      role="treeitem"
      :data-node-id="node.id"
      :aria-label="node.label"
      :aria-selected="selected === node.id"
      :aria-expanded="node.children !== undefined ? expanded.includes(node.id) : undefined"
      :aria-owns="
        node.children !== undefined && expanded.includes(node.id)
          ? `${branchId}-${node.id}-group`
          : undefined
      "
      :tabindex="focused === node.id ? 0 : -1"
      :label="node.label"
      v-bind="{
        ...(node.icon ? { icon: node.icon } : {}),
        ...(node.expandedIcon !== undefined ? { expandedIcon: node.expandedIcon } : {}),
      }"
      :expandable="node.children !== undefined"
      :selected="selected === node.id"
      :expanded="expanded.includes(node.id)"
      @focus.self="emit('focus-node', node.id)"
      @click="emit('activate', node)"
      @toggle="emit('toggle', node.id)"
    />

    <ul
      v-if="node.children !== undefined && expanded.includes(node.id)"
      :id="`${branchId}-${node.id}-group`"
      class="ui-tree-branch__group"
      role="group"
    >
      <ui-tree-branch
        :nodes="node.children"
        :selected="selected"
        :expanded="expanded"
        :focused="focused"
        @activate="emit('activate', $event)"
        @toggle="emit('toggle', $event)"
        @focus-node="emit('focus-node', $event)"
      />
    </ul>
  </li>
</template>

<style scoped>
@layer deansu.components {
  .ui-tree-branch__node {
    min-width: 0;
    list-style: none;
    outline: none;
  }

  .ui-tree-branch__node {
    cursor: pointer;
  }

  .ui-tree-branch__node:focus-visible {
    outline: var(--deansu-focus-outline-width) solid var(--deansu-color-focus);
    outline-offset: calc(-1 * var(--deansu-focus-outline-width));
  }

  .ui-tree-branch__group {
    min-width: 0;
    margin: 0;
    padding: 0;
    padding-inline-start: var(--deansu-space-16);
    list-style: none;
  }
}
</style>
