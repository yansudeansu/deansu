<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import UiButton from '../../atoms/button/UiButton.vue'
import UiLink from '../../atoms/link/UiLink.vue'
import UiText from '../../atoms/text/UiText.vue'
import UiCascadeDeclaration from '../../molecules/cascade-declaration/UiCascadeDeclaration.vue'
import UiCollapsible from '../../molecules/collapsible/UiCollapsible.vue'
import UiSourceLocation from '../../molecules/source-location/UiSourceLocation.vue'
import UiTree from '../tree/UiTree.vue'
import type { UiTreeNode } from '../tree/types.js'
import type {
  UiCascadeEducationalReference,
  UiCascadeInspectorProps,
  UiCascadeSource,
} from './types.js'

const props = withDefaults(defineProps<UiCascadeInspectorProps>(), {
  disabled: false,
  readOnly: false,
})

const emit = defineEmits<{
  'update:modelValue': [id: string]
  navigate: [source: UiCascadeSource]
}>()

const browsing = ref(false)
const expanded = ref<readonly string[]>([])
const browseButton = useTemplateRef<InstanceType<typeof UiButton>>('browseButton')

const selected = computed(() => props.targets.find((target) => target.id === props.modelValue))

const educationalReferences = computed(() => {
  const references = new Map<string, UiCascadeEducationalReference>()
  const seenIds = new Set<string>()

  for (const property of selected.value?.properties ?? []) {
    for (const reference of property.references ?? []) {
      if (!seenIds.has(reference.id) && !references.has(reference.url)) {
        references.set(reference.url, reference)
        seenIds.add(reference.id)
      }
    }
  }

  return [...references.values()]
})

interface EducationalReferenceGroup {
  readonly key: string
  readonly topic?: string
  readonly references: UiCascadeEducationalReference[]
}

const educationalReferenceGroups = computed(() => {
  const groups = new Map<string, EducationalReferenceGroup>()

  for (const reference of educationalReferences.value) {
    const topic = reference.providerLabel ? reference.topic : undefined
    const key = JSON.stringify(topic ? ['topic', topic] : ['reference', reference.id])
    const existing = groups.get(key)

    if (existing) {
      existing.references.push(reference)
    } else {
      groups.set(key, {
        key,
        ...(topic ? { topic } : {}),
        references: [reference],
      })
    }
  }

  return [...groups.values()]
})

const treeNodes = computed(() => {
  function build(parentId?: string): readonly UiTreeNode[] {
    return props.targets
      .filter((target) => target.parentId === parentId)
      .map((target) => {
        const children = build(target.id)

        return {
          id: target.id,
          label: target.source ? `${target.label} (${target.source.label})` : target.label,
          ...(children.length ? { children } : {}),
        }
      })
  }

  return build()
})

watch(
  () => props.targets.length,
  (count) => {
    if (count === 0) {
      browsing.value = false
      expanded.value = []
    }
  },
)

function toggleBrowser(): void {
  if (!browsing.value) {
    expanded.value = props.targets
      .filter((target) => props.targets.some((child) => child.parentId === target.id))
      .map((target) => target.id)
  }

  browsing.value = !browsing.value
}

async function selectTarget(id: string): Promise<void> {
  emit('update:modelValue', id)
  browsing.value = false
  await nextTick()

  if (document.activeElement !== document.body) {
    return
  }

  const button = browseButton.value?.$el

  if (button instanceof HTMLButtonElement && !button.disabled) {
    button.focus({ preventScroll: true })
  }
}
</script>

<template>
  <div class="ui-cascade-inspector">
    <div class="ui-cascade-inspector__target">
      <div class="ui-cascade-inspector__header">
        <ui-text variant="caption" tone="secondary"> Selected element </ui-text>

        <ui-button
          v-if="!readOnly"
          ref="browseButton"
          size="sm"
          variant="outline"
          :disabled="disabled || !targets.length"
          :aria-expanded="browsing"
          @click="toggleBrowser"
        >
          {{ browsing ? 'Back' : 'Browse elements' }}
        </ui-button>
      </div>

      <template v-if="selected">
        <ui-text variant="code">{{ selected.label }}</ui-text>

        <ui-source-location
          v-if="selected.source"
          :label="selected.source.label"
          :read-only="readOnly"
          :disabled="disabled"
          @navigate="emit('navigate', selected.source)"
        />
      </template>

      <ui-text v-else variant="caption" tone="secondary"> No element selected </ui-text>
    </div>

    <ui-tree
      v-if="browsing && !disabled && !readOnly"
      v-model:expanded="expanded"
      :nodes="treeNodes"
      :model-value="modelValue"
      label="Elements"
      @update:model-value="selectTarget"
    />

    <template v-else-if="selected?.properties.length">
      <div v-for="notice in selected.notices" :key="notice.id" class="ui-cascade-inspector__notice">
        <strong>{{ notice.title }}</strong>
        <ui-text variant="caption" tone="secondary">
          {{ notice.description }}
        </ui-text>
      </div>

      <ui-collapsible
        v-for="(property, index) in selected.properties"
        :key="selected.id + ':' + property.name"
        class="ui-cascade-inspector__property"
        :summary="property.name"
        variant="compact"
        :open="index === 0"
      >
        <template #meta>
          <span v-if="property.status">{{ property.status }} · </span>
          {{ property.declarations.length }}
          {{ property.declarations.length === 1 ? 'declaration' : 'declarations' }}
        </template>

        <div class="ui-cascade-inspector__rows">
          <ui-text
            v-if="property.summary || (property.details === undefined && property.explanation)"
            variant="caption"
            tone="secondary"
            class="ui-cascade-inspector__explanation"
          >
            {{ property.summary ?? property.explanation }}
          </ui-text>

          <div v-if="property.valueResolution" class="ui-cascade-inspector__value">
            <div class="ui-cascade-inspector__value-heading">
              <ui-text variant="caption" tone="secondary"> Substituted value </ui-text>
              <ui-text variant="code">
                {{ property.valueResolution.value || 'Empty value' }}
              </ui-text>
            </div>

            <div
              v-for="origin in property.valueResolution.origins"
              :key="origin.id"
              class="ui-cascade-inspector__value-origin"
            >
              <ui-text variant="caption" tone="secondary">
                {{ origin.name }} · {{ origin.label }}
              </ui-text>

              <ui-text v-if="property.valueResolution.origins.length > 1" variant="code">
                {{ origin.value || 'Empty value' }}
              </ui-text>

              <ui-source-location
                v-if="origin.source"
                :label="origin.source.label"
                :read-only="readOnly"
                :disabled="disabled"
                @navigate="emit('navigate', origin.source)"
              />
            </div>
          </div>

          <ui-cascade-declaration
            v-for="declaration in property.declarations"
            :key="declaration.id"
            :selector="declaration.selector"
            :property="declaration.property"
            :value="declaration.value"
            :reason="declaration.reason"
            :kind="declaration.kind"
            v-bind="{
              ...(declaration.specificity !== undefined
                ? { specificity: declaration.specificity }
                : {}),
              ...(declaration.important !== undefined ? { important: declaration.important } : {}),
            }"
          >
            <template v-if="declaration.context" #context>
              <ui-text as="span" variant="caption" tone="secondary">
                {{ declaration.context }}
              </ui-text>
            </template>

            <template v-if="declaration.source" #source>
              <ui-source-location
                :label="declaration.source.label"
                :read-only="readOnly"
                :disabled="disabled"
                @navigate="emit('navigate', declaration.source)"
              />
            </template>
          </ui-cascade-declaration>

          <ui-collapsible
            v-if="property.details?.length"
            summary="Analysis details"
            variant="compact"
          >
            <div class="ui-cascade-inspector__details">
              <ui-text
                v-for="detail in property.details"
                :key="detail"
                variant="caption"
                tone="secondary"
              >
                {{ detail }}
              </ui-text>
            </div>
          </ui-collapsible>
        </div>
      </ui-collapsible>

      <ui-collapsible
        v-if="educationalReferences.length"
        :key="selected.id + ':references'"
        class="ui-cascade-inspector__references"
        summary="Learn more"
        variant="compact"
      >
        <div class="ui-cascade-inspector__details">
          <div
            v-for="group in educationalReferenceGroups"
            :key="group.key"
            class="ui-cascade-inspector__reference-group"
          >
            <ui-text v-if="group.topic" variant="caption">
              {{ group.topic }}
            </ui-text>

            <div class="ui-cascade-inspector__reference-links">
              <ui-link
                v-for="reference in group.references"
                :key="reference.id"
                :href="reference.url"
                :aria-label="reference.label"
                target="_blank"
                rel="noopener noreferrer"
                class="ui-cascade-inspector__reference"
              >
                {{ group.topic ? reference.providerLabel : reference.label }}
              </ui-link>
            </div>
          </div>
        </div>
      </ui-collapsible>
    </template>

    <ui-text v-else variant="caption" tone="secondary"> No declarations to inspect. </ui-text>
  </div>
</template>

<style scoped>
@layer deansu.components {
  .ui-cascade-inspector {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--deansu-space-8);
    min-width: 0;
  }

  .ui-cascade-inspector__target {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--deansu-space-4);
    padding: var(--deansu-space-8);
    border-radius: var(--deansu-radius-sm);
    background-color: var(--deansu-color-surface-recessed);
  }

  .ui-cascade-inspector__header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--deansu-space-4);
  }

  .ui-cascade-inspector__value {
    display: grid;
    gap: var(--deansu-space-8);
    min-width: 0;
    padding: var(--deansu-space-8);
    overflow-wrap: anywhere;
  }

  .ui-cascade-inspector__value-heading {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--deansu-space-4);
  }

  .ui-cascade-inspector__value-origin {
    display: grid;
    gap: var(--deansu-space-4);
    min-width: 0;
  }

  .ui-cascade-inspector__rows {
    display: grid;
    gap: var(--deansu-space-4);
    min-width: 0;
  }

  .ui-cascade-inspector__property + .ui-cascade-inspector__property {
    border-block-start: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
  }

  .ui-cascade-inspector__notice {
    display: grid;
    gap: var(--deansu-space-4);
    padding: var(--deansu-space-8);
    border: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
    border-radius: var(--deansu-radius-sm);
    font-size: var(--deansu-font-size-caption);
  }

  .ui-cascade-inspector__details {
    display: grid;
    gap: var(--deansu-space-8);
    padding: var(--deansu-space-8);
    overflow-wrap: anywhere;
  }

  .ui-cascade-inspector__reference-group {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--deansu-space-4) var(--deansu-space-8);
    min-width: 0;
  }

  .ui-cascade-inspector__reference-links {
    display: flex;
    flex-wrap: wrap;
    gap: var(--deansu-space-4) var(--deansu-space-8);
    min-width: 0;
  }

  .ui-cascade-inspector__reference {
    font-size: var(--deansu-font-size-caption);
  }

  .ui-cascade-inspector__explanation {
    padding: var(--deansu-space-4) var(--deansu-space-8);
    overflow-wrap: anywhere;
  }
}
</style>
