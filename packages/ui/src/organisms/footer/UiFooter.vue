<script setup lang="ts">
defineSlots<{
  default: () => unknown
  actions?: () => unknown
}>()
</script>

<template>
  <footer class="ui-footer">
    <div class="ui-footer__container">
      <div class="ui-footer__content">
        <slot />
      </div>

      <div v-if="$slots.actions" class="ui-footer__actions">
        <slot name="actions" />
      </div>
    </div>
  </footer>
</template>

<style scoped>
@layer deansu.components {
  .ui-footer {
    border-top: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
    background-color: var(--deansu-color-background);
  }

  .ui-footer__container {
    box-sizing: border-box;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--deansu-space-24);
    width: 100%;
    max-width: var(--deansu-layout-content-width);
    margin-inline: auto;
    padding-block: var(--deansu-space-24);
    padding-inline: clamp(var(--deansu-layout-gutter), 4vw, var(--deansu-space-48));
  }

  .ui-footer__content,
  .ui-footer__actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--deansu-space-24);
  }
}
</style>
