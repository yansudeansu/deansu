<script setup lang="ts">
import type { PotentialCustomPropertyCycle } from '@deansu/core'
import type { DiagnosticSeverity, SourceLocation, StyleConflictCandidate } from '@deansu/contracts'
import {
  UiBadge,
  UiDetails,
  UiInput,
  UiSegmentedControl,
  UiText,
  type UiSegmentedControlOption,
} from '@deansu/ui'
import { computed, ref } from 'vue'
import type { PlaygroundAnalysisResult, PlaygroundDiagnostic } from '../playground/analysis.js'
import { groupPlaygroundConflicts } from '../playground/conflict-groups.js'
import { getPlaygroundFilename, groupPlaygroundOccurrences } from '../playground/findings.js'
import PlaygroundCascade from './PlaygroundCascade.vue'
import PlaygroundDeclaration from './PlaygroundDeclaration.vue'
import PlaygroundDependencyGraph from './PlaygroundDependencyGraph.vue'
import PlaygroundSourceLocation from './PlaygroundSourceLocation.vue'

type AnalysisFilter = 'explorer' | 'cascade' | 'diagnostics' | 'graph'

const emit = defineEmits<{
  navigate: [location: SourceLocation]
}>()

const props = defineProps<{
  readonly result: PlaygroundAnalysisResult | null
  readonly status: 'pending' | 'ready' | 'error'
}>()

const filter = ref<AnalysisFilter>('explorer')
const query = ref('')

const options: readonly UiSegmentedControlOption<AnalysisFilter>[] = [
  { value: 'explorer', label: 'Explorer' },
  { value: 'cascade', label: 'Cascade' },
  { value: 'diagnostics', label: 'Diagnostics' },
  { value: 'graph', label: 'Graph' },
]

const sections = computed(() => {
  if (!props.result) {
    return []
  }

  const { classes, customProperties } = props.result.findings

  return [
    {
      label: 'Classes',
      prefix: '.',
      groups: groupPlaygroundOccurrences(
        classes.definitions,
        classes.references.flatMap((reference) =>
          reference.kind === 'unresolved' ? [] : [reference],
        ),
      ),
    },
    {
      label: 'Custom properties',
      prefix: '',
      groups: groupPlaygroundOccurrences(customProperties.definitions, customProperties.references),
    },
  ]
})

const matches = computed(() => {
  const term = query.value.trim().toLowerCase()

  return sections.value
    .map((section) => ({
      ...section,
      groups: section.groups.filter((group) =>
        (section.prefix + group.name).toLowerCase().includes(term),
      ),
    }))
    .filter((section) => section.groups.length > 0)
})

const showUnresolved = ref(false)
const showCycles = ref(false)
const showConflicts = ref(false)

const unresolved = computed(
  () => props.result?.findings.customProperties.potentiallyUnresolvedReferences ?? [],
)

const cycles = computed(() => props.result?.findings.customProperties.potentialCycles ?? [])

const conflictGroups = computed(() =>
  groupPlaygroundConflicts(props.result?.findings.potentialStyleConflicts ?? []),
)

function isConditional(candidate: StyleConflictCandidate): boolean {
  return (
    candidate.rule.conditions.length > 0 ||
    candidate.selector.pattern?.some(({ tests }) => tests.some((test) => test.kind === 'hover')) ===
      true
  )
}

function cyclePath(cycle: PotentialCustomPropertyCycle): string {
  const names = cycle.definitions.map((item) => item.name)
  const [first] = names

  return first === undefined ? '' : [...names, first].join(' → ')
}

function diagnosticSummary(items: readonly PlaygroundDiagnostic[], inferred: number): string {
  const counts: Record<DiagnosticSeverity, number> = {
    error: 0,
    warning: 0,
    info: 0,
    hint: 0,
  }

  for (const item of items) {
    counts[item.severity] += 1
  }

  return (
    [
      counts.error && counts.error + (counts.error === 1 ? ' error' : ' errors'),
      counts.warning && counts.warning + (counts.warning === 1 ? ' warning' : ' warnings'),
      counts.info && counts.info + ' info',
      counts.hint && counts.hint + (counts.hint === 1 ? ' hint' : ' hints'),
      inferred && inferred + (inferred === 1 ? ' inferred finding' : ' inferred findings'),
    ]
      .filter(Boolean)
      .join(', ') || 'No diagnostics or inferred findings.'
  )
}

const statusMessage = computed(() => {
  if (props.status === 'error') {
    return 'Analysis could not complete.'
  }

  if (props.status === 'pending') {
    return props.result ? 'Updating analysis. Showing previous results.' : 'Analyzing documents…'
  }

  if (!props.result) {
    return 'No analysis results available.'
  }

  if (filter.value === 'explorer' && query.value.trim()) {
    const count = matches.value.reduce((sum, section) => sum + section.groups.length, 0)

    return count === 1 ? '1 match' : count + ' matches'
  }

  if (filter.value === 'diagnostics') {
    const inferred = unresolved.value.length + cycles.value.length + conflictGroups.value.length

    return diagnosticSummary(props.result.diagnostics, inferred)
  }

  if (filter.value === 'cascade') {
    return 'Inferred results'
  }

  if (filter.value === 'graph') {
    return ''
  }

  return `${props.result.documents.length} documents, ${props.result.findings.styleRules.length} style rules`
})
</script>

<template>
  <div class="analysis-results">
    <div class="analysis-results__toolbar">
      <ui-segmented-control v-model="filter" :options="options" label="Analysis result type" />

      <ui-text class="analysis-results__status" variant="caption" tone="secondary" role="status">
        {{ statusMessage }}
      </ui-text>
    </div>

    <div class="analysis-results__body" :aria-busy="status === 'pending'">
      <ui-text v-if="status === 'error'" tone="secondary">
        Edit the source or reset the example to try again.
      </ui-text>

      <template v-else-if="result">
        <playground-cascade
          v-if="filter === 'cascade'"
          :result="result"
          :disabled="status !== 'ready'"
          @navigate="emit('navigate', $event)"
        />

        <playground-dependency-graph
          v-else-if="filter === 'graph'"
          :result="result"
          :disabled="status !== 'ready'"
          @navigate="emit('navigate', $event)"
        />

        <template v-else-if="filter === 'diagnostics'">
          <ul v-if="result.diagnostics.length" class="analysis-results__diagnostics">
            <li
              v-for="(diagnostic, index) in result.diagnostics"
              :key="index"
              class="analysis-results__diagnostic"
            >
              <div class="analysis-results__diagnostic-header">
                <ui-badge
                  :variant="diagnostic.severity === 'hint' ? 'neutral' : diagnostic.severity"
                >
                  {{ diagnostic.severity }}
                </ui-badge>

                <playground-source-location
                  v-if="diagnostic.location"
                  :location="diagnostic.location"
                  :disabled="status !== 'ready'"
                  @navigate="emit('navigate', $event)"
                />

                <ui-text v-else as="span" variant="code" tone="muted">
                  {{ getPlaygroundFilename(diagnostic.uri) }}
                </ui-text>
              </div>

              <ui-text variant="label">{{ diagnostic.message }}</ui-text>
              <ui-text variant="code" tone="muted">{{ diagnostic.code }}</ui-text>

              <ui-text variant="caption" tone="secondary">
                Reported by {{ diagnostic.source }}
              </ui-text>

              <div v-if="diagnostic.relatedLocations?.length" class="analysis-results__related">
                <ui-text as="span" variant="caption">Related locations</ui-text>

                <playground-source-location
                  v-for="(location, position) in diagnostic.relatedLocations"
                  :key="position"
                  :location="location"
                  :disabled="status !== 'ready'"
                  @navigate="emit('navigate', $event)"
                />
              </div>
            </li>
          </ul>

          <ui-details
            v-if="unresolved.length"
            v-model:open="showUnresolved"
            class="analysis-results__unresolved"
            summary="Potentially unresolved references"
          >
            <template #meta> {{ unresolved.length }} </template>

            <template v-if="showUnresolved">
              <ui-text variant="caption" tone="secondary">
                No matching definition was found in the analyzed source.
              </ui-text>

              <ul class="analysis-results__diagnostics">
                <li
                  v-for="(reference, index) in unresolved"
                  :key="index"
                  class="analysis-results__diagnostic"
                >
                  <div class="analysis-results__diagnostic-header">
                    <ui-text as="span" variant="code">
                      {{ reference.name }}
                    </ui-text>

                    <playground-source-location
                      :location="reference.location"
                      :disabled="status !== 'ready'"
                      @navigate="emit('navigate', $event)"
                    />
                  </div>

                  <ui-text variant="caption" tone="secondary">
                    Used in <code>{{ reference.declaration.property }}</code>
                  </ui-text>

                  <ui-text v-if="!reference.fallback" variant="label"> No fallback </ui-text>

                  <ui-text v-else-if="reference.fallback.text === ''" variant="label">
                    Empty fallback
                  </ui-text>

                  <ui-text v-else-if="!reference.fallback.text.trim()" variant="label">
                    Whitespace fallback
                  </ui-text>

                  <ui-text v-else variant="label">
                    Fallback <code>{{ reference.fallback.text.trim() }}</code>
                  </ui-text>
                </li>
              </ul>
            </template>
          </ui-details>

          <ui-details
            v-if="cycles.length"
            v-model:open="showCycles"
            class="analysis-results__cycles"
            summary="Potential custom property cycles"
          >
            <template #meta> {{ cycles.length }} </template>

            <template v-if="showCycles">
              <ui-text variant="caption" tone="secondary">
                These definitions form a cycle if they apply together.
              </ui-text>

              <ul class="analysis-results__diagnostics">
                <li
                  v-for="(cycle, index) in cycles"
                  :key="index"
                  class="analysis-results__diagnostic"
                >
                  <ui-text variant="code">
                    {{ cyclePath(cycle) }}
                  </ui-text>

                  <div
                    v-for="(definition, step) in cycle.definitions"
                    :key="step"
                    class="analysis-results__diagnostic-header"
                  >
                    <ui-text as="span" variant="caption">
                      Definition of <code>{{ definition.name }}</code>
                    </ui-text>

                    <playground-source-location
                      :location="definition.location"
                      :disabled="status !== 'ready'"
                      @navigate="emit('navigate', $event)"
                    />
                  </div>
                </li>
              </ul>
            </template>
          </ui-details>

          <ui-details
            v-if="conflictGroups.length"
            v-model:open="showConflicts"
            class="analysis-results__conflicts"
            summary="Potential style conflicts"
          >
            <template #meta>
              {{ conflictGroups.length }}
            </template>

            <template v-if="showConflicts">
              <ui-text variant="caption" tone="secondary">
                These declarations may overlap. Overrides can be intentional.
              </ui-text>

              <ul class="analysis-results__diagnostics">
                <li
                  v-for="(group, index) in conflictGroups"
                  :key="index"
                  class="analysis-results__diagnostic analysis-results__conflict"
                >
                  <div class="analysis-results__conflict-heading">
                    <code>{{ group.properties.join(', ') }}</code>

                    <ui-text as="span" variant="caption" tone="secondary">
                      {{ group.candidates.length }} declarations
                    </ui-text>
                  </div>

                  <div
                    v-for="(candidate, position) in group.candidates"
                    :key="position"
                    class="analysis-results__conflict-row"
                  >
                    <playground-declaration :candidate="candidate" />

                    <div class="analysis-results__conflict-meta">
                      <ui-badge v-if="isConditional(candidate)" variant="neutral">
                        Conditional
                      </ui-badge>

                      <playground-source-location
                        :location="candidate.declaration.location"
                        :disabled="status !== 'ready'"
                        @navigate="emit('navigate', $event)"
                      />
                    </div>
                  </div>
                </li>
              </ul>
            </template>
          </ui-details>
        </template>

        <template v-else>
          <ui-input
            v-model="query"
            type="search"
            aria-label="Filter classes and custom properties"
            placeholder="Filter classes and custom properties"
            autocomplete="off"
            :spellcheck="false"
          />

          <ui-text v-if="!matches.length" tone="secondary" class="analysis-results__empty">
            {{
              query.trim()
                ? 'No names match this filter.'
                : 'No classes or custom properties discovered.'
            }}
          </ui-text>

          <ui-details
            v-for="section in matches"
            :key="section.label + (query.trim() ? '-filtered' : '')"
            class="analysis-results__section"
            :summary="section.label"
            open
          >
            <template #meta>
              {{ section.groups.length }}
            </template>

            <ui-details
              v-for="group in section.groups"
              :key="group.name"
              class="analysis-results__finding"
            >
              <template #summary>
                <code class="analysis-results__name">
                  {{ section.prefix + group.name }}
                </code>
              </template>

              <template #meta>
                {{ group.definitions.length }} def. {{ group.references.length }} ref.
              </template>

              <div class="analysis-results__locations">
                <div>
                  <ui-text variant="label">Definitions</ui-text>

                  <ui-text v-if="group.definitions.length === 0" variant="caption" tone="muted">
                    No local definition discovered.
                  </ui-text>

                  <ul v-else>
                    <li v-for="(location, index) in group.definitions" :key="index">
                      <playground-source-location
                        :location="location"
                        :disabled="status !== 'ready'"
                        @navigate="emit('navigate', $event)"
                      />
                    </li>
                  </ul>
                </div>

                <div>
                  <ui-text variant="label">References</ui-text>

                  <ui-text v-if="group.references.length === 0" variant="caption" tone="muted">
                    No local references discovered.
                  </ui-text>

                  <ul v-else>
                    <li v-for="(location, index) in group.references" :key="index">
                      <playground-source-location
                        :location="location"
                        :disabled="status !== 'ready'"
                        @navigate="emit('navigate', $event)"
                      />
                    </li>
                  </ul>
                </div>
              </div>
            </ui-details>
          </ui-details>
        </template>
      </template>
    </div>
  </div>
</template>

<style scoped>
.analysis-results {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: auto minmax(0, 1fr);
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  border: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
  border-radius: var(--deansu-radius-md);
  background-color: var(--deansu-color-surface);
}

.analysis-results__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--deansu-space-8) var(--deansu-space-16);
  padding: var(--deansu-space-12);
  border-bottom: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
}

.analysis-results__status {
  flex: 1 1 13rem;
  min-width: 0;
  overflow-wrap: anywhere;
}

.analysis-results__body {
  min-height: 0;
  padding: var(--deansu-space-12);
  overflow-y: auto;
}

.analysis-results__empty,
.analysis-results__section:first-of-type {
  margin-block-start: var(--deansu-space-8);
}

.analysis-results__section + .analysis-results__section {
  border-block-start: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
}

.analysis-results__finding {
  border-bottom: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
}

.analysis-results__finding:last-child {
  border-bottom: 0;
}

.analysis-results__name {
  color: var(--deansu-color-primary-text);
  font-family: var(--deansu-font-family-code);
  font-size: var(--deansu-font-size-code);
}

.analysis-results__locations {
  display: grid;
  gap: var(--deansu-space-16);
  padding-inline: var(--deansu-space-16);
}

.analysis-results__locations ul,
.analysis-results__diagnostics {
  display: grid;
  gap: var(--deansu-space-8);
  margin: var(--deansu-space-4) 0 0;
  padding: 0;
  list-style: none;
}

.analysis-results__diagnostic {
  display: grid;
  gap: var(--deansu-space-8);
  padding: var(--deansu-space-12);
  border: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
  border-radius: var(--deansu-radius-md);
  overflow-wrap: anywhere;
}

.analysis-results__unresolved:not(:first-child),
.analysis-results__cycles:not(:first-child),
.analysis-results__conflicts:not(:first-child) {
  margin-block-start: var(--deansu-space-12);
  border-top: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
}

.analysis-results__related {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--deansu-space-8);
}

.analysis-results__diagnostic-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--deansu-space-8);
}

.analysis-results__conflict {
  gap: var(--deansu-space-12);
}

.analysis-results__conflict-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--deansu-space-8);
  padding-block-end: var(--deansu-space-8);
  border-block-end: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
}

.analysis-results__conflict-heading code {
  color: var(--deansu-color-syntax-property);
  font-family: var(--deansu-font-family-code);
  font-size: var(--deansu-font-size-code);
  font-weight: var(--deansu-font-weight-semibold);
  overflow-wrap: anywhere;
}

.analysis-results__conflict-row {
  display: grid;
  min-width: 0;
  gap: var(--deansu-space-4);
}

.analysis-results__conflict-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--deansu-space-8);
}

.analysis-results__conflict-meta > :last-child {
  margin-inline-start: auto;
}
</style>
