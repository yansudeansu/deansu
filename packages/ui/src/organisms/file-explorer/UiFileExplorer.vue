<script setup lang="ts">
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import UiButton from '../../atoms/button/UiButton.vue'
import type { UiHeadingLevel } from '../../atoms/heading/types.js'
import UiIcon from '../../atoms/icon/UiIcon.vue'
import UiIconButton from '../../atoms/icon-button/UiIconButton.vue'
import UiEmptyState from '../../molecules/empty-state/UiEmptyState.vue'
import UiPanelHeader from '../../molecules/panel-header/UiPanelHeader.vue'
import UiTree from '../tree/UiTree.vue'
import type { UiTreeNode } from '../tree/types.js'
import type { UiFileExplorerProps, UiFileTreeNode } from './types.js'

const props = defineProps<UiFileExplorerProps>()

const emit = defineEmits<{
  'update:modelValue': [id: string]
  'update:expanded': [ids: readonly string[]]
  'create-file': [parentId: string | null]
  'create-folder': [parentId: string | null]
  rename: [id: string]
  remove: [id: string]
}>()

function toTreeNodes(nodes: readonly UiFileTreeNode[]): readonly UiTreeNode[] {
  return nodes.map((node) =>
    node.kind === 'folder'
      ? {
          id: node.id,
          label: node.label,
          icon: 'folder',
          expandedIcon: 'folder-open',
          children: toTreeNodes(node.children),
        }
      : {
          id: node.id,
          label: node.label,
          icon: 'file',
        },
  )
}

const content = useTemplateRef<HTMLDivElement>('content')

const treeNodes = computed(() => toTreeNodes(props.nodes))

watch(
  () => props.nodes.length,
  async (count, previousCount) => {
    if (count !== 0 || previousCount === 0) {
      return
    }

    const focused = document.activeElement

    if (!focused || !content.value?.contains(focused)) {
      return
    }

    await nextTick()

    if (
      props.nodes.length !== 0 ||
      focused.isConnected ||
      document.activeElement !== document.body
    ) {
      return
    }

    content.value
      ?.querySelector<HTMLButtonElement>('.ui-empty-state button')
      ?.focus({ preventScroll: true })
  },
)

const selection = computed(() => {
  function find(
    nodes: readonly UiFileTreeNode[],
    parentId: string | null,
  ): { node: UiFileTreeNode; parentId: string | null } | undefined {
    for (const node of nodes) {
      if (node.id === props.modelValue) {
        return { node, parentId }
      }

      if (node.kind === 'folder') {
        const result = find(node.children, node.id)

        if (result) {
          return result
        }
      }
    }

    return undefined
  }

  return find(props.nodes, null)
})

const destination = computed(() => {
  const selected = selection.value

  if (!selected) {
    return null
  }

  return selected.node.kind === 'folder' ? selected.node.id : selected.parentId
})

function renameSelected(): void {
  if (selection.value) {
    emit('rename', selection.value.node.id)
  }
}

function removeSelected(): void {
  if (selection.value) {
    emit('remove', selection.value.node.id)
  }
}
</script>

<template>
  <div class="ui-file-explorer">
    <ui-panel-header :heading="label" :level="level">
      <template #actions>
        <ui-icon-button
          icon="file-plus"
          label="New file"
          size="sm"
          @click="emit('create-file', destination)"
        />
        <ui-icon-button
          icon="folder-plus"
          label="New folder"
          size="sm"
          @click="emit('create-folder', destination)"
        />
        <ui-icon-button
          icon="edit"
          label="Rename selected item"
          size="sm"
          :disabled="!selection"
          @click="renameSelected"
        />
        <ui-icon-button
          icon="trash"
          label="Delete selected item"
          size="sm"
          :disabled="!selection"
          @click="removeSelected"
        />
      </template>
    </ui-panel-header>

    <div ref="content" class="ui-file-explorer__content">
      <ui-tree
        v-if="nodes.length"
        :nodes="treeNodes"
        :model-value="modelValue"
        :expanded="expanded"
        :label="label"
        @update:model-value="emit('update:modelValue', $event)"
        @update:expanded="emit('update:expanded', $event)"
      />

      <ui-empty-state
        v-else
        heading="No files yet"
        :level="level === 6 ? 6 : ((level + 1) as UiHeadingLevel)"
        description="Create a file to start your workspace."
        icon="folder-open"
      >
        <template #actions>
          <ui-button variant="outline" size="sm" @click="emit('create-file', null)">
            <ui-icon name="plus" size="sm" />
            New file
          </ui-button>
        </template>
      </ui-empty-state>
    </div>
  </div>
</template>

<style scoped>
@layer deansu.components {
  .ui-file-explorer {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }

  .ui-file-explorer__content {
    flex: 1;
    min-width: 0;
    min-height: 0;
    overflow: auto;
  }
}
</style>
