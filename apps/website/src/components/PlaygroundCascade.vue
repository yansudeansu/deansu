<script setup lang="ts">
import type { SourceLocation } from '@deansu/contracts'
import { UiButton, UiDetails, UiText } from '@deansu/ui'
import { computed, nextTick, ref, watch } from 'vue'
import type { PlaygroundAnalysisResult } from '../playground/analysis.js'
import { cascadeReports, cascadeTargets, initialCascadeTarget } from '../playground/cascade.js'
import PlaygroundSourceLocation from './PlaygroundSourceLocation.vue'

const emit = defineEmits<{
  navigate: [location: SourceLocation]
}>()

const props = defineProps<{
  readonly result: PlaygroundAnalysisResult
  readonly disabled?: boolean
  readonly preview?: {
    readonly target: string
    readonly property: string
  }
}>()

const targets = computed(() => cascadeTargets(props.result))
const selectedKey = ref('')
const browsing = ref(false)
const toolbar = ref<HTMLDivElement>()

async function choose(key: string) {
  selectedKey.value = key
  browsing.value = false

  await nextTick()

  toolbar.value?.querySelector('button')?.focus()
}

const selected = computed(() =>
  targets.value.find((target) =>
    props.preview ? target.name === props.preview.target : target.key === selectedKey.value,
  ),
)

watch(
  targets,
  (items) => {
    if (items.some((item) => item.key === selectedKey.value)) {
      return
    }

    const next = initialCascadeTarget(items, props.result.findings.styleRules)

    selectedKey.value = next?.key ?? ''

    browsing.value = false
  },
  { immediate: true },
)

const reports = computed(() => {
  if (!selected.value) {
    return []
  }

  const items = cascadeReports(props.result.findings.styleRules, selected.value)

  return props.preview ? items.filter(({ name }) => name === props.preview?.property) : items
})
</script>

<template>
  <div v-if="selected" class="cascade">
    <div ref="toolbar" class="cascade__toolbar">
      <ui-button v-if="!preview" size="sm" variant="outline" @click="browsing = !browsing">
        {{ browsing ? 'Back to properties' : 'Browse elements' }}
      </ui-button>

      <code class="cascade__selector">
        {{ selected.name }}
      </code>

      <playground-source-location
        v-if="selected.element.origin === 'authored'"
        :location="selected.element.startTagLocation ?? selected.element.location"
        :disabled="disabled === true"
        :read-only="preview !== undefined"
        @navigate="emit('navigate', $event)"
      />

      <ui-text v-else as="span" variant="caption" tone="secondary"> Implicit </ui-text>
    </div>

    <ol v-if="browsing" class="cascade__elements" aria-label="HTML elements">
      <li v-for="item in targets" :key="item.key" :data-depth="Math.min(item.depth, 6)">
        <ui-button
          class="cascade__element"
          size="sm"
          variant="ghost"
          :aria-current="item.key === selected.key ? 'true' : 'false'"
          @click="choose(item.key)"
        >
          <code>{{ item.label }}</code>
        </ui-button>
      </li>
    </ol>

    <div v-show="!browsing" :key="selected.key" class="cascade__properties">
      <ui-text v-if="!reports.length" variant="label" tone="secondary">
        No property findings for this element.
      </ui-text>

      <ui-details
        v-for="({ name, report }, position) in reports"
        :key="name"
        :open="position === 0"
      >
        <template #summary>
          <code class="cascade__property">{{ name }}</code>
        </template>

        <template #meta>
          {{ report.rows.length }}
          {{ report.rows.length === 1 ? 'declaration' : 'declarations' }}
        </template>

        <div class="cascade__report">
          <ui-text v-if="report.trail.length > 1" variant="caption" tone="secondary">
            Color inheritance
            <code>{{ report.trail.join(' → ') }}</code>
          </ui-text>

          <ui-text v-if="report.note" variant="caption" tone="secondary">
            {{ report.note }}
          </ui-text>

          <ul v-if="report.rows.length" class="cascade__rules">
            <li
              v-for="({ candidate, label, kind }, index) in report.rows"
              :key="index"
              class="cascade__row"
              :class="'cascade__row--' + kind"
            >
              <div>
                <code class="cascade__selector">
                  {{ candidate.selector.text }}
                </code>

                <ui-text
                  v-if="candidate.selector.specificity"
                  as="span"
                  variant="caption"
                  tone="secondary"
                >
                  Specificity {{ candidate.selector.specificity.join(',') }}
                </ui-text>

                <strong>{{ label }}</strong>
              </div>

              <div>
                <code class="cascade__declaration">
                  <span>{{ candidate.declaration.property }}</span>:
                  {{ candidate.declaration.value.trim()
                  }}<span v-if="candidate.declaration.important"> !important</span>;
                </code>

                <playground-source-location
                  :location="candidate.declaration.location"
                  :disabled="disabled === true"
                  :read-only="preview !== undefined"
                  @navigate="emit('navigate', $event)"
                />
              </div>
            </li>
          </ul>
        </div>
      </ui-details>
    </div>
  </div>

  <ui-text v-else variant="label" tone="secondary">
    Add an HTML element to inspect its styles.
  </ui-text>
</template>

<style scoped>
.cascade,
.cascade__report,
.cascade__rules,
.cascade__row {
  display: grid;
  min-width: 0;
  gap: var(--deansu-space-4);
}

.cascade,
.cascade__report {
  grid-template-columns: minmax(0, 1fr);
  gap: var(--deansu-space-8);
}

.cascade__toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--deansu-space-8);
  overflow-wrap: anywhere;
}

.cascade__toolbar > :last-child {
  margin-inline-start: auto;
}

.cascade__elements > li[data-depth='1'] {
  padding-inline-start: calc(var(--deansu-space-12) * 1);
}

.cascade__elements > li[data-depth='2'] {
  padding-inline-start: calc(var(--deansu-space-12) * 2);
}

.cascade__elements > li[data-depth='3'] {
  padding-inline-start: calc(var(--deansu-space-12) * 3);
}

.cascade__elements > li[data-depth='4'] {
  padding-inline-start: calc(var(--deansu-space-12) * 4);
}

.cascade__elements > li[data-depth='5'] {
  padding-inline-start: calc(var(--deansu-space-12) * 5);
}

.cascade__elements > li[data-depth='6'] {
  padding-inline-start: calc(var(--deansu-space-12) * 6);
}

.cascade__element {
  width: 100%;
  justify-content: flex-start;
  text-align: start;
  overflow-wrap: anywhere;
}

.cascade__element[aria-current='true'] {
  background: var(--deansu-color-surface-hover);
  color: var(--deansu-color-primary-text);
}

.cascade__properties > * {
  border-top: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
}

.cascade__property {
  color: var(--deansu-color-syntax-property);
}

.cascade__row {
  font-size: var(--deansu-font-size-caption);
  color: var(--deansu-color-text-secondary);
}

.cascade__elements,
.cascade__rules {
  margin: 0;
  padding: 0;
  list-style: none;
}

.cascade__row {
  background-color: var(--deansu-color-code-background);
  border-inline-start: var(--deansu-border-width-2) solid var(--deansu-color-border-subtle);
  padding: var(--deansu-space-8) var(--deansu-space-12);
  border-radius: var(--deansu-radius-sm);
  overflow-wrap: anywhere;
}

.cascade__row > div {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: var(--deansu-space-4) var(--deansu-space-12);
  min-width: 0;
}

.cascade__row > div > :last-child {
  margin-inline-start: auto;
}

.cascade__row--leading {
  border-inline-start-color: var(--deansu-color-primary);
}

.cascade__row--leading strong {
  color: var(--deansu-color-primary-text);
}

.cascade code {
  font-family: var(--deansu-font-family-code);
}

.cascade__selector,
.cascade__declaration {
  font-size: var(--deansu-font-size-code);
}

.cascade__selector {
  color: var(--deansu-color-syntax-selector);
}

.cascade__declaration {
  color: var(--deansu-color-syntax-plain);
}

.cascade__declaration span {
  color: var(--deansu-color-syntax-property);
}

.cascade__row--lower .cascade__declaration {
  text-decoration: line-through;
}
</style>
