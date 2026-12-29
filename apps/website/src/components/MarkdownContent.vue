<script setup lang="ts">
import { UiHeadingAnchor, UiText } from '@deansu/ui'
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import MarkdownDiagram from './MarkdownDiagram.vue'
import { renderMarkdownSections } from '../content/markdown-sections.js'

const props = defineProps<{
  readonly source: string
  readonly anchors?: boolean
  readonly reservedHeadingIds?: readonly string[]
  readonly headingIdPrefix?: string
}>()

const sections = computed(() =>
  renderMarkdownSections(
    props.source,
    props.reservedHeadingIds,
    props.anchors ?? false,
    props.headingIdPrefix,
  ),
)
const copyStatus = ref('')

async function copyCode(event: MouseEvent): Promise<void> {
  const target = event.target

  if (!(target instanceof Element)) {
    return
  }

  const button = target.closest<HTMLButtonElement>('button[data-copy-code]')
  const code = button?.closest('.markdown-code-block')?.querySelector('pre code')

  if (!button || !code) {
    return
  }

  copyStatus.value = ''

  try {
    await navigator.clipboard.writeText(code.textContent ?? '')
    button.textContent = 'Copied'
    copyStatus.value = 'Code copied to clipboard.'
  } catch {
    button.textContent = 'Copy failed'
    copyStatus.value = 'Unable to copy code to clipboard.'
  }
}
</script>

<template>
  <div class="markdown-content">
    <div class="markdown-content__body" @click="copyCode">
      <template v-for="(section, index) in sections" :key="index">
        <router-link
          v-if="section.kind === 'heading'"
          v-slot="{ href, navigate }"
          :to="{ path: $route.path, query: $route.query, hash: '#' + section.id }"
          custom
        >
          <ui-heading-anchor
            :id="section.id"
            :level="section.level"
            :href="href"
            :icon-only="section.hasLinks || !section.text"
            :label="'Link to ' + (section.text || section.id)"
            @click="navigate"
          >
            <!-- eslint-disable-next-line vue/no-v-html, vue/no-v-text-v-html-on-component -- Markdown disables raw HTML; UiText renders a single element without supplied slot content. -->
            <ui-text as="span" variant="inherit" v-html="section.html" />
          </ui-heading-anchor>
        </router-link>

        <markdown-diagram
          v-else-if="section.kind === 'diagram'"
          class="markdown-content__diagram"
          :source="section.source"
        >
          <!-- eslint-disable-next-line vue/no-v-html -- Mermaid source is escaped by the Markdown renderer. -->
          <div v-html="section.html"></div>
        </markdown-diagram>

        <!-- eslint-disable-next-line vue/no-v-html -- Markdown disables raw HTML and code is escaped or highlighted. -->
        <div v-else v-html="section.html"></div>
      </template>
    </div>

    <span class="markdown-content__status" role="status">{{ copyStatus }}</span>
  </div>
</template>

<style scoped>
.markdown-content {
  min-width: 0;
  color: var(--deansu-color-text-secondary);
  line-height: var(--deansu-line-height-relaxed);
  overflow-wrap: anywhere;
}

.markdown-content__diagram {
  margin-block: 0 var(--deansu-space-24);
}

.markdown-content__diagram :deep(.markdown-code-block) {
  margin: 0;
  border: 0;
  border-radius: 0;
}

.markdown-content :deep(h2) {
  margin-block: var(--deansu-space-32) var(--deansu-space-16);
  color: var(--deansu-color-text);
}

.markdown-content :deep(h3) {
  margin-block: var(--deansu-space-24) var(--deansu-space-12);
  color: var(--deansu-color-text);
}

.markdown-content :deep(p) {
  margin-block: 0 var(--deansu-space-16);
}

.markdown-content :deep(ul),
.markdown-content :deep(ol) {
  margin-block: 0 var(--deansu-space-16);
  padding-inline-start: var(--deansu-space-24);
}

.markdown-content :deep(li + li) {
  margin-top: var(--deansu-space-8);
}

.markdown-content :deep(.markdown-table) {
  max-width: 100%;
  margin-block: 0 var(--deansu-space-24);
  overflow-x: auto;
}

.markdown-content :deep(table) {
  width: 100%;
  border-collapse: collapse;
  overflow-wrap: normal;
  word-break: normal;
}

.markdown-content :deep(th),
.markdown-content :deep(td) {
  padding: var(--deansu-space-12) var(--deansu-space-16);
  border: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
  text-align: start;
  vertical-align: top;
}

.markdown-content :deep(th) {
  background-color: var(--deansu-color-surface);
  color: var(--deansu-color-text);
  font-weight: var(--deansu-font-weight-medium);
}

.markdown-content :deep(table code) {
  overflow-wrap: break-word;
}

.markdown-content :deep(code) {
  font-family: var(--deansu-font-family-code);
  font-size: var(--deansu-font-size-code);
}

.markdown-content :deep(:not(pre) > code) {
  padding: var(--deansu-space-2) var(--deansu-space-4);
  border-radius: var(--deansu-radius-sm);
  background-color: var(--deansu-color-surface);
  color: var(--deansu-color-primary-text);
}

.markdown-content :deep(.markdown-code-block) {
  min-width: 0;
  margin: 0 0 var(--deansu-space-24);
  overflow: hidden;
  border: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
  border-radius: var(--deansu-radius-lg);
  background-color: var(--deansu-color-surface);
}

.markdown-content :deep(.markdown-code-block__header) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--deansu-space-12);
  padding: var(--deansu-space-8) var(--deansu-space-16);
  border-bottom: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
  color: var(--deansu-color-text-muted);
  font-family: var(--deansu-font-family-code);
  font-size: var(--deansu-font-size-code);
}

.markdown-content :deep(.markdown-code-block__copy) {
  min-height: var(--deansu-control-height-sm);
  padding-inline: var(--deansu-space-12);
  border: 0;
  border-radius: var(--deansu-radius-sm);
  background-color: transparent;
  color: var(--deansu-color-text-secondary);
  font-family: var(--deansu-font-family-body);
  font-size: var(--deansu-font-size-label);
  font-weight: var(--deansu-font-weight-medium);
  cursor: pointer;
}

.markdown-content :deep(.markdown-code-block__copy:hover) {
  background-color: var(--deansu-color-surface-hover);
  color: var(--deansu-color-text);
}

.markdown-content :deep(pre) {
  margin: 0;
  padding: var(--deansu-space-16) var(--deansu-space-20);
  overflow-x: auto;
  background-color: var(--deansu-color-code-background);
  color: var(--deansu-color-syntax-plain);
  font-family: var(--deansu-font-family-code);
  font-size: var(--deansu-font-size-code);
  line-height: var(--deansu-line-height-relaxed);
}

.markdown-content :deep(pre code) {
  white-space: pre;
  overflow-wrap: normal;
  word-break: normal;
}

.markdown-content :deep(.hljs-comment),
.markdown-content :deep(.hljs-quote) {
  color: var(--deansu-color-syntax-comment);
}

.markdown-content :deep(.hljs-keyword),
.markdown-content :deep(.hljs-meta) {
  color: var(--deansu-color-syntax-keyword);
}

.markdown-content :deep(.hljs-selector-tag),
.markdown-content :deep(.hljs-selector-class),
.markdown-content :deep(.hljs-selector-id),
.markdown-content :deep(.hljs-selector-attr),
.markdown-content :deep(.hljs-selector-pseudo),
.markdown-content :deep(.hljs-name) {
  color: var(--deansu-color-syntax-selector);
}

.markdown-content :deep(.hljs-property),
.markdown-content :deep(.hljs-attr),
.markdown-content :deep(.hljs-attribute) {
  color: var(--deansu-color-syntax-property);
}

.markdown-content :deep(.hljs-built_in),
.markdown-content :deep(.hljs-title) {
  color: var(--deansu-color-syntax-function);
}

.markdown-content :deep(.hljs-variable),
.markdown-content :deep(.hljs-template-variable) {
  color: var(--deansu-color-syntax-variable);
}

.markdown-content :deep(.hljs-string) {
  color: var(--deansu-color-syntax-string);
}

.markdown-content :deep(.hljs-number),
.markdown-content :deep(.hljs-literal) {
  color: var(--deansu-color-syntax-number);
}

.markdown-content__status {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
</style>
