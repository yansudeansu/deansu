<script setup lang="ts">
withDefaults(
  defineProps<{
    readonly inspectorExpanded?: boolean
  }>(),
  {
    inspectorExpanded: false,
  },
)

defineSlots<{
  toolbar?: () => unknown
  sidebar: () => unknown
  default: () => unknown
  inspector: () => unknown
  status?: () => unknown
}>()
</script>

<template>
  <div
    class="ui-workspace-layout"
    :class="{ 'ui-workspace-layout--inspector-expanded': inspectorExpanded }"
  >
    <div v-if="$slots.toolbar" class="ui-workspace-layout__toolbar">
      <slot name="toolbar" />
    </div>

    <div class="ui-workspace-layout__body">
      <div class="ui-workspace-layout__sidebar">
        <slot name="sidebar" />
      </div>

      <div class="ui-workspace-layout__content">
        <slot />
      </div>

      <div class="ui-workspace-layout__inspector">
        <slot name="inspector" />
      </div>
    </div>

    <div v-if="$slots.status" class="ui-workspace-layout__status">
      <slot name="status" />
    </div>
  </div>
</template>

<style scoped>
@layer deansu.components {
  .ui-workspace-layout {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
    border: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
    border-radius: var(--deansu-radius-md);
    background-color: var(--deansu-color-surface);
  }

  .ui-workspace-layout__body {
    display: grid;
    flex: 1;
    grid-template-columns: minmax(0, 15rem) minmax(0, 1fr) clamp(22rem, 28vw, 26rem);
    min-height: 0;
  }

  .ui-workspace-layout__sidebar,
  .ui-workspace-layout__content,
  .ui-workspace-layout__inspector {
    min-width: 0;
    min-height: 0;
    overflow: auto;
  }

  .ui-workspace-layout__sidebar {
    border-inline-end: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
  }

  .ui-workspace-layout__inspector {
    border-inline-start: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
  }

  .ui-workspace-layout__toolbar,
  .ui-workspace-layout__status {
    flex-shrink: 0;
    min-width: 0;
  }

  .ui-workspace-layout__toolbar {
    border-bottom: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
  }

  .ui-workspace-layout__status {
    border-top: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
  }

  .ui-workspace-layout--inspector-expanded .ui-workspace-layout__body {
    grid-template-columns: minmax(0, 1fr);
  }

  .ui-workspace-layout--inspector-expanded .ui-workspace-layout__sidebar,
  .ui-workspace-layout--inspector-expanded .ui-workspace-layout__content {
    display: none;
  }

  .ui-workspace-layout--inspector-expanded .ui-workspace-layout__inspector {
    border: 0;
  }

  @media (max-width: 64rem) {
    .ui-workspace-layout__body {
      grid-template-columns: minmax(0, 1fr);
    }

    .ui-workspace-layout__sidebar,
    .ui-workspace-layout__content,
    .ui-workspace-layout__inspector {
      overflow: visible;
    }

    .ui-workspace-layout__sidebar {
      border-inline-end: 0;
      border-bottom: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
    }

    .ui-workspace-layout__inspector {
      border-inline-start: 0;
      border-top: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
    }
  }
}
</style>
