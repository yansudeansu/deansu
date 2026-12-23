<script setup lang="ts">
import { UiButton, UiText } from '@deansu/ui'
import { ref } from 'vue'

const isMoved = ref(false)

const durations = ['instant', 'fast', 'normal', 'slow', 'long'] as const
const easings = ['linear', 'standard', 'enter', 'exit'] as const
</script>

<template>
  <div class="motion-foundations" :class="{ 'motion-foundations--moved': isMoved }">
    <div class="motion-foundations__actions">
      <ui-button @click="isMoved = !isMoved">
        {{ isMoved ? 'Reset samples' : 'Play motion' }}
      </ui-button>

      <ui-text tone="muted" variant="label">
        Compare how duration and easing affect movement.
      </ui-text>
    </div>

    <ui-text class="motion-foundations__reduced-motion" tone="secondary">
      Reduced motion is enabled. Transitions use the instant duration.
    </ui-text>

    <section>
      <h2 class="motion-foundations__heading">Duration</h2>

      <ul class="motion-foundations__samples">
        <li v-for="duration in durations" :key="duration" class="motion-foundations__row">
          <code>--deansu-duration-{{ duration }}</code>

          <div class="motion-foundations__track" aria-hidden="true">
            <div
              class="motion-foundations__travel"
              :class="`motion-foundations__duration--${duration}`"
            >
              <span class="motion-foundations__marker" />
            </div>
          </div>
        </li>
      </ul>
    </section>

    <section>
      <h2 class="motion-foundations__heading">Easing</h2>

      <ul class="motion-foundations__samples">
        <li v-for="easing in easings" :key="easing" class="motion-foundations__row">
          <code>--deansu-easing-{{ easing }}</code>

          <div class="motion-foundations__track" aria-hidden="true">
            <div
              class="motion-foundations__travel motion-foundations__duration--long"
              :class="`motion-foundations__easing--${easing}`"
            >
              <span class="motion-foundations__marker" />
            </div>
          </div>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.motion-foundations {
  display: grid;
  gap: var(--deansu-space-32);
  color: var(--deansu-color-text);
}

.motion-foundations__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--deansu-space-16);
}

.motion-foundations__heading {
  margin: 0 0 var(--deansu-space-16);
  font-size: var(--deansu-font-size-h3);
  font-weight: var(--deansu-font-weight-semibold);
}

.motion-foundations__samples {
  display: grid;
  margin: 0;
  padding: 0;
  list-style: none;
}

.motion-foundations__row {
  display: grid;
  grid-template-columns: minmax(0, 18rem) minmax(0, 1fr);
  align-items: center;
  gap: var(--deansu-space-16);
  padding-block: var(--deansu-space-12);
  border-bottom: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
}

.motion-foundations__row code {
  color: var(--deansu-color-text-muted);
  font-family: var(--deansu-font-family-code);
  font-size: var(--deansu-font-size-caption);
  overflow-wrap: anywhere;
}

.motion-foundations__track {
  min-width: 0;
  max-width: var(--deansu-width-480);
  padding: var(--deansu-space-4);
  border-radius: var(--deansu-radius-full);
  background-color: var(--deansu-color-surface-recessed);
  border: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
}

.motion-foundations__travel {
  width: calc(100% - var(--deansu-size-24));
  transition-property: transform;
  transition-duration: var(--motion-duration, var(--deansu-duration-normal));
  transition-timing-function: var(--motion-easing, var(--deansu-easing-standard));
}

.motion-foundations--moved .motion-foundations__travel {
  transform: translateX(100%);
}

.motion-foundations__marker {
  display: block;
  width: var(--deansu-size-24);
  height: var(--deansu-size-24);
  border-radius: var(--deansu-radius-full);
  background-color: var(--deansu-color-primary);
}

.motion-foundations__duration--instant {
  --motion-duration: var(--deansu-duration-instant);
}

.motion-foundations__duration--fast {
  --motion-duration: var(--deansu-duration-fast);
}

.motion-foundations__duration--normal {
  --motion-duration: var(--deansu-duration-normal);
}

.motion-foundations__duration--slow {
  --motion-duration: var(--deansu-duration-slow);
}

.motion-foundations__duration--long {
  --motion-duration: var(--deansu-duration-long);
}

.motion-foundations__easing--linear {
  --motion-easing: var(--deansu-easing-linear);
}

.motion-foundations__easing--standard {
  --motion-easing: var(--deansu-easing-standard);
}

.motion-foundations__easing--enter {
  --motion-easing: var(--deansu-easing-enter);
}

.motion-foundations__easing--exit {
  --motion-easing: var(--deansu-easing-exit);
}

.motion-foundations__reduced-motion {
  display: none;
}

@media (prefers-reduced-motion: reduce) {
  .motion-foundations__reduced-motion {
    display: block;
  }
}

@media (max-width: 40rem) {
  .motion-foundations__row {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--deansu-space-8);
  }
}
</style>
