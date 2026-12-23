<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  readonly kind: 'palette' | 'semantic'
}>()

interface ColorGroup {
  readonly title: string
  readonly tokens: readonly string[]
}

const shades = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const

const families = [
  'neutral',
  'violet',
  'indigo',
  'blue',
  'cyan',
  'teal',
  'green',
  'lime',
  'yellow',
  'amber',
  'orange',
  'red',
  'pink',
] as const

const palette: readonly ColorGroup[] = [
  {
    title: 'Base colors',
    tokens: ['white', 'black'],
  },
  ...families.map((family) => ({
    title: family.charAt(0).toUpperCase() + family.slice(1),
    tokens: shades.map((shade) => `${family}-${shade}`),
  })),
]

function createRoleGroup(title: string, role: string): ColorGroup {
  return {
    title,
    tokens: [role, `${role}-hover`, `${role}-active`, `on-${role}`, `${role}-subtle`],
  }
}

const semantic: readonly ColorGroup[] = [
  {
    title: 'Primary',
    tokens: [...createRoleGroup('Primary', 'primary').tokens, 'primary-text'],
  },
  createRoleGroup('Secondary', 'secondary'),
  createRoleGroup('Success', 'success'),
  createRoleGroup('Information', 'info'),
  createRoleGroup('Warning', 'warning'),
  createRoleGroup('Error', 'error'),
  {
    title: 'Backgrounds and surfaces',
    tokens: [
      'background',
      'surface',
      'surface-elevated',
      'surface-recessed',
      'surface-hover',
      'surface-active',
    ],
  },
  {
    title: 'Text',
    tokens: ['text', 'text-secondary', 'text-muted'],
  },
  {
    title: 'Borders',
    tokens: ['border-subtle', 'border', 'border-strong'],
  },
  {
    title: 'Focus and links',
    tokens: ['focus', 'link', 'link-hover'],
  },
  {
    title: 'Disabled states',
    tokens: ['disabled-background', 'disabled-text'],
  },
  {
    title: 'Text selection',
    tokens: ['selection-background', 'selection-text'],
  },
]

const groups = computed(() => (props.kind === 'palette' ? palette : semantic))
</script>

<template>
  <div class="color-foundations">
    <p class="color-foundations__description">
      All color tokens use the <code>--deansu-color-</code> prefix.
      <template v-if="kind === 'palette'">
        Primitive colors remain consistent across themes.
      </template>
      <template v-else>
        Semantic colors adapt to the selected theme and express the purpose of each color.
      </template>
    </p>

    <section v-for="group in groups" :key="group.title">
      <h2 class="color-foundations__heading">
        {{ group.title }}
      </h2>

      <ul
        class="color-foundations__swatches"
        :class="{
          'color-foundations__swatches--semantic': kind === 'semantic',
        }"
      >
        <li v-for="token in group.tokens" :key="token" class="color-foundations__swatch">
          <svg
            class="color-foundations__sample"
            viewBox="0 0 1 1"
            preserveAspectRatio="none"
            aria-hidden="true"
            focusable="false"
          >
            <rect width="1" height="1" :fill="`var(--deansu-color-${token})`" />
          </svg>

          <code :title="`--deansu-color-${token}`">{{ token }}</code>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.color-foundations {
  display: grid;
  gap: var(--deansu-space-32);
  color: var(--deansu-color-text);
}

.color-foundations__description {
  margin: 0;
  color: var(--deansu-color-text-secondary);
}

.color-foundations__heading {
  margin: 0 0 var(--deansu-space-12);
  font-size: var(--deansu-font-size-h3);
  font-weight: var(--deansu-font-weight-semibold);
}

.color-foundations__swatches {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 5.5rem), 1fr));
  gap: var(--deansu-space-8);
  margin: 0;
  padding: 0;
  list-style: none;
}

.color-foundations__swatches--semantic {
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 11rem), 1fr));
}

.color-foundations__swatch {
  display: grid;
  gap: var(--deansu-space-8);
  min-width: 0;
}

.color-foundations__sample {
  display: block;
  width: 100%;
  height: var(--deansu-size-48);
  overflow: hidden;
  border: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
  border-radius: var(--deansu-radius-md);
}

.color-foundations__swatch code {
  color: var(--deansu-color-text-secondary);
  font-family: var(--deansu-font-family-code);
  font-size: var(--deansu-font-size-caption);
  overflow-wrap: anywhere;
}
</style>
