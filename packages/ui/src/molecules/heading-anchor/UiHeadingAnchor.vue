<script setup lang="ts">
import UiHeading from '../../atoms/heading/UiHeading.vue'
import UiIcon from '../../atoms/icon/UiIcon.vue'
import UiLink from '../../atoms/link/UiLink.vue'
import type { UiHeadingAnchorProps } from './types.js'

withDefaults(defineProps<UiHeadingAnchorProps>(), {
  variant: 'default',
})

const emit = defineEmits<{
  click: [event: MouseEvent]
}>()
</script>

<template>
  <ui-heading :id="id" :level="level" :variant="variant" class="ui-heading-anchor" tabindex="-1">
    <slot v-if="iconOnly" />
    <ui-link
      :href="href"
      :aria-label="iconOnly ? label : undefined"
      class="ui-heading-anchor__link"
      @click="emit('click', $event)"
    >
      <slot v-if="!iconOnly" />
      <ui-icon name="link" size="sm" class="ui-heading-anchor__icon" />
    </ui-link>
  </ui-heading>
</template>

<style scoped>
@layer deansu.components {
  .ui-heading-anchor {
    scroll-margin-block-start: var(--deansu-space-24);
    overflow-wrap: anywhere;
  }

  .ui-heading-anchor__link {
    color: inherit;
    text-decoration: none;
    border-radius: var(--deansu-radius-sm);
  }

  .ui-heading-anchor__link:hover,
  .ui-heading-anchor__link:focus-visible {
    color: inherit;
    text-decoration: underline;
  }

  .ui-heading-anchor__icon {
    margin-inline-start: var(--deansu-space-8);
    color: var(--deansu-color-text-muted);
    vertical-align: middle;
  }

  .ui-heading-anchor__link:hover .ui-heading-anchor__icon,
  .ui-heading-anchor__link:focus-visible .ui-heading-anchor__icon {
    color: var(--deansu-color-link);
  }
}
</style>
