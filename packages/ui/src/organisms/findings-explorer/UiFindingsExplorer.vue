<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import UiInput from '../../atoms/input/UiInput.vue'
import UiText from '../../atoms/text/UiText.vue'
import UiCollapsible from '../../molecules/collapsible/UiCollapsible.vue'
import UiEmptyState from '../../molecules/empty-state/UiEmptyState.vue'
import UiFindingGroup from '../../molecules/finding-group/UiFindingGroup.vue'
import UiFindingSection from '../../molecules/finding-section/UiFindingSection.vue'
import UiSourceLocation from '../../molecules/source-location/UiSourceLocation.vue'
import type { UiFindingSource, UiFindingsExplorerProps } from './types.js'

const props = withDefaults(defineProps<UiFindingsExplorerProps>(), {
  disabled: false,
})

const emit = defineEmits<{
  navigate: [source: UiFindingSource]
}>()

const root = useTemplateRef<HTMLDivElement>('root')
const query = ref('')

const total = computed(() =>
  props.categories.reduce((count, category) => count + category.findings.length, 0),
)

const visible = computed(() => {
  const filter = query.value.trim().toLowerCase()

  return props.categories
    .map((category) => ({
      ...category,
      findings: category.findings.filter((finding) => finding.label.toLowerCase().includes(filter)),
    }))
    .filter((category) => category.findings.length > 0)
})

const visibleCount = computed(() =>
  visible.value.reduce((count, category) => count + category.findings.length, 0),
)

function identifySources(sources: readonly UiFindingSource[]) {
  const occurrences = new Map<string, number>()

  return sources.map((source) => {
    const identity = JSON.stringify([source.documentUri, source.start, source.end])
    const occurrence = occurrences.get(identity) ?? 0

    occurrences.set(identity, occurrence + 1)

    return {
      key: JSON.stringify([identity, occurrence]),
      source,
    }
  })
}

watch(visible, async () => {
  const previous = document.activeElement

  if (!previous || !root.value?.contains(previous)) {
    return
  }

  await nextTick()

  if (previous.isConnected || document.activeElement !== document.body || props.disabled) {
    return
  }

  root.value
    ?.querySelector<HTMLInputElement>('input[type="search"]:not(:disabled)')
    ?.focus({ preventScroll: true })
})
</script>

<template>
  <div ref="root" class="ui-findings-explorer">
    <ui-input
      v-model="query"
      type="search"
      aria-label="Filter findings"
      placeholder="Filter findings"
      :disabled="disabled"
    />

    <ui-text as="span" variant="caption" tone="secondary" role="status">
      {{ visibleCount }} of {{ total }} findings
    </ui-text>

    <ui-empty-state
      v-if="!total"
      heading="No findings yet"
      :level="level"
      description="No symbols were discovered by the analysis."
    />

    <ui-empty-state
      v-else-if="!visible.length"
      heading="No matching findings"
      :level="level"
      description="Try a different search term."
    />

    <div v-else class="ui-findings-explorer__categories">
      <ui-collapsible
        v-for="category in visible"
        :key="category.id"
        :summary="category.label"
        variant="compact"
        open
      >
        <template #meta>
          {{ category.findings.length }}
        </template>

        <ui-finding-group
          v-for="finding in category.findings"
          :key="finding.id"
          :label="finding.label"
          :monospace="finding.monospace ?? true"
          v-bind="finding.summary !== undefined ? { summary: finding.summary } : {}"
        >
          <ui-finding-section
            v-for="section in finding.sections"
            :key="section.id"
            :label="section.label"
            v-bind="section.count !== undefined ? { count: section.count } : {}"
          >
            <ui-text v-if="section.description" variant="caption" tone="secondary">
              {{ section.description }}
            </ui-text>

            <div
              v-for="{ key, source } in identifySources(section.sources)"
              :key="key"
              class="ui-findings-explorer__source"
            >
              <ui-text v-if="source.excerpt" variant="code">
                {{ source.excerpt }}
              </ui-text>

              <ui-source-location
                :label="source.label"
                :disabled="disabled"
                @navigate="emit('navigate', source)"
              >
                <template v-if="source.context" #context>
                  {{ source.context }}
                </template>
              </ui-source-location>
            </div>
          </ui-finding-section>
        </ui-finding-group>
      </ui-collapsible>
    </div>
  </div>
</template>

<style scoped>
@layer deansu.components {
  .ui-findings-explorer,
  .ui-findings-explorer__categories,
  .ui-findings-explorer__source {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    min-width: 0;
  }

  .ui-findings-explorer {
    gap: var(--deansu-space-8);
  }

  .ui-findings-explorer__categories {
    gap: var(--deansu-space-8);
  }

  .ui-findings-explorer__categories > * + * {
    padding-block-start: var(--deansu-space-8);
    border-block-start: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
  }

  .ui-findings-explorer__source {
    gap: var(--deansu-space-4);
    justify-items: start;
    overflow-wrap: anywhere;
  }
}
</style>
