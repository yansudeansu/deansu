<script setup lang="ts">
defineSlots<{
  default: () => unknown
  navigation?: () => unknown
  actions?: () => unknown
}>()
</script>

<template>
  <footer class="ui-footer">
    <div
      class="ui-footer__container"
      :class="{ 'ui-footer__container--with-navigation': $slots.navigation }"
    >
      <div class="ui-footer__content">
        <slot />
      </div>

      <nav v-if="$slots.navigation" class="ui-footer__navigation" aria-label="Footer navigation">
        <slot name="navigation" />
      </nav>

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

  .ui-footer__container--with-navigation {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    align-items: start;
    column-gap: var(--deansu-space-32);
  }

  .ui-footer__container--with-navigation .ui-footer__content {
    flex-direction: column;
    align-items: flex-start;
    gap: var(--deansu-space-8);
  }

  .ui-footer__navigation {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-self: center;
    gap: var(--deansu-space-8);
  }

  .ui-footer__navigation :deep(a) {
    color: var(--deansu-color-text-secondary);
    font-family: var(--deansu-font-family-body);
    font-size: var(--deansu-font-size-label);
    line-height: var(--deansu-line-height-relaxed);
    text-decoration: none;
  }

  .ui-footer__navigation :deep(a:hover),
  .ui-footer__navigation :deep(a:focus-visible) {
    color: var(--deansu-color-primary-text);
    text-decoration: underline;
    text-underline-offset: var(--deansu-space-4);
  }

  .ui-footer__container--with-navigation .ui-footer__actions {
    flex-direction: column;
    align-items: flex-start;
    justify-self: end;
    gap: var(--deansu-space-8);
  }

  @media (max-width: 40rem) {
    .ui-footer__container--with-navigation {
      grid-template-columns: minmax(0, 1fr);
    }

    .ui-footer__navigation,
    .ui-footer__container--with-navigation .ui-footer__actions {
      justify-self: start;
    }
  }
}
</style>
