<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import UiButton from '../../atoms/button/UiButton.vue'
import UiSeverityIndicator from '../../atoms/severity-indicator/UiSeverityIndicator.vue'
import UiText from '../../atoms/text/UiText.vue'
import UiTooltip from '../../atoms/tooltip/UiTooltip.vue'
import type { UiSeverity } from '../../atoms/severity-indicator/types.js'
import UiDiagnosticItem from '../../molecules/diagnostic-item/UiDiagnosticItem.vue'
import UiEmptyState from '../../molecules/empty-state/UiEmptyState.vue'
import UiSourceLocation from '../../molecules/source-location/UiSourceLocation.vue'
import type { UiDiagnosticsPanelProps, UiDiagnosticSource } from './types.js'

const props = withDefaults(defineProps<UiDiagnosticsPanelProps>(), {
  disabled: false,
})

const emit = defineEmits<{
  navigate: [source: UiDiagnosticSource]
}>()

const filters = useTemplateRef<HTMLElement>('filters')
const excluded = ref<readonly UiSeverity[]>([])

const counts = computed(() => {
  const result: Record<UiSeverity, number> = {
    error: 0,
    warning: 0,
    info: 0,
    hint: 0,
  }

  for (const diagnostic of props.diagnostics) {
    result[diagnostic.severity] += 1
  }

  return result
})

const visible = computed(() =>
  props.diagnostics.filter((diagnostic) => !excluded.value.includes(diagnostic.severity)),
)

async function showAll(event: MouseEvent): Promise<void> {
  const trigger = event.currentTarget
  const ownedFocus = trigger === document.activeElement

  excluded.value = []

  if (!ownedFocus) {
    return
  }

  await nextTick()

  if (
    !(trigger instanceof HTMLElement) ||
    trigger.isConnected ||
    document.activeElement !== document.body
  ) {
    return
  }

  filters.value
    ?.querySelector<HTMLButtonElement>('button:not(:disabled)')
    ?.focus({ preventScroll: true })
}

function identifyRelatedLocations(sources: readonly UiDiagnosticSource[]) {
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

function toggle(severity: UiSeverity): void {
  excluded.value = excluded.value.includes(severity)
    ? excluded.value.filter((item) => item !== severity)
    : [...excluded.value, severity]
}
</script>

<template>
  <div class="ui-diagnostics-panel">
    <div
      ref="filters"
      class="ui-diagnostics-panel__filters"
      role="group"
      aria-label="Filter by severity"
    >
      <ui-tooltip
        v-for="summary in summaries"
        :key="summary.severity"
        :text="summary.label"
        placement="bottom"
        decorative
      >
        <ui-button
          size="sm"
          :variant="excluded.includes(summary.severity) ? 'ghost' : 'outline'"
          :aria-label="`${summary.label}: ${counts[summary.severity]}`"
          :aria-pressed="!excluded.includes(summary.severity)"
          :disabled="disabled"
          @click="toggle(summary.severity)"
        >
          <ui-severity-indicator
            :severity="summary.severity"
            :label="summary.label"
            :count="counts[summary.severity]"
            variant="count"
            decorative
          />
        </ui-button>
      </ui-tooltip>
    </div>

    <ui-empty-state
      v-if="!diagnostics.length"
      heading="No diagnostics"
      :level="level"
      description="No problems were reported by the analysis."
    />

    <ui-empty-state
      v-else-if="!visible.length"
      heading="No matching diagnostics"
      :level="level"
      description="Change the severity filters to show more findings."
    >
      <template #actions>
        <ui-button size="sm" variant="outline" :disabled="disabled" @click="showAll">
          Show all
        </ui-button>
      </template>
    </ui-empty-state>

    <ul v-else class="ui-diagnostics-panel__list">
      <li v-for="diagnostic in visible" :key="diagnostic.id">
        <ui-diagnostic-item
          :severity="diagnostic.severity"
          :severity-label="diagnostic.severityLabel"
          :title="diagnostic.title"
          v-bind="
            diagnostic.description !== undefined ? { description: diagnostic.description } : {}
          "
        >
          <template v-if="diagnostic.source" #source>
            <ui-source-location
              :label="diagnostic.source.label"
              :disabled="disabled"
              @navigate="emit('navigate', diagnostic.source)"
            />
          </template>

          <template v-if="diagnostic.relatedLocations?.length" #related>
            <ui-text variant="caption" tone="secondary"> Related locations </ui-text>

            <ui-source-location
              v-for="{ key, source } in identifyRelatedLocations(diagnostic.relatedLocations)"
              :key="key"
              :label="source.label"
              :disabled="disabled"
              @navigate="emit('navigate', source)"
            />
          </template>
        </ui-diagnostic-item>
      </li>
    </ul>
  </div>
</template>

<style scoped>
@layer deansu.components {
  .ui-diagnostics-panel {
    display: grid;
    gap: var(--deansu-space-8);
    min-width: 0;
  }

  .ui-diagnostics-panel__filters {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--deansu-space-4);
  }

  .ui-diagnostics-panel__list {
    display: grid;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .ui-diagnostics-panel__list > li + li {
    border-block-start: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
  }
}
</style>
