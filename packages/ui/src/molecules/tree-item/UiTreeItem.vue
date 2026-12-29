<script setup lang="ts">
import UiIcon from '../../atoms/icon/UiIcon.vue'
import type { UiTreeItemProps } from './types.js'

withDefaults(defineProps<UiTreeItemProps>(), {
  expandable: false,
  selected: false,
  expanded: false,
})
const emit = defineEmits<{
  toggle: []
}>()
</script>

<template>
  <div class="ui-tree-item" :class="{ 'ui-tree-item--selected': selected }">
    <span class="ui-tree-item__disclosure" @click.stop="expandable && emit('toggle')">
      <ui-icon v-if="expandable" :name="expanded ? 'chevron-down' : 'chevron-right'" size="sm" />
    </span>

    <ui-icon v-if="icon" :name="expanded && expandedIcon ? expandedIcon : icon" size="sm" />

    <span class="ui-tree-item__label">{{ label }}</span>
  </div>
</template>

<style scoped>
@layer deansu.components {
  .ui-tree-item {
    display: flex;
    box-sizing: border-box;
    align-items: center;
    min-width: 0;
    min-height: var(--deansu-control-height-sm);
    gap: var(--deansu-space-6);
    padding-inline: var(--deansu-space-8);
    border-radius: var(--deansu-radius-sm);
    color: var(--deansu-color-text-muted);
    font-family: var(--deansu-font-family-mono);
    font-size: var(--deansu-font-size-label);
    line-height: var(--deansu-line-height-compact);
    transition: background-color var(--deansu-duration-fast) var(--deansu-easing-standard);
  }

  .ui-tree-item:hover {
    background-color: var(--deansu-color-surface-hover);
    color: var(--deansu-color-text);
  }

  .ui-tree-item--selected,
  .ui-tree-item--selected:hover {
    background-color: var(--deansu-color-primary-subtle);
    color: var(--deansu-color-primary-text);
    font-weight: var(--deansu-font-weight-medium);
  }

  .ui-tree-item__disclosure {
    display: inline-flex;
    flex-shrink: 0;
    width: var(--deansu-icon-size-sm);
    align-items: center;
    justify-content: center;
  }

  .ui-tree-item__label {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}
</style>
