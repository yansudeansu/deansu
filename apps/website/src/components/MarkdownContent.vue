<script setup lang="ts">
import { computed, ref } from 'vue'
import { markdown } from '../content/markdown.js'

const props = defineProps<{
  readonly source: string
}>()

const renderedHtml = computed(() => markdown.render(props.source))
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
    <!-- eslint-disable-next-line vue/no-v-html -- Markdown disables raw HTML and code is escaped or highlighted. -->
    <div class="markdown-content__body" @click="copyCode" v-html="renderedHtml"></div>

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

.markdown-content :deep(table) {
  width: 100%;
  margin-block: 0 var(--deansu-space-24);
  border-collapse: collapse;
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
