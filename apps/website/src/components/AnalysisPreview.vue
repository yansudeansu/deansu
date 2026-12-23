<script setup lang="ts">
import { UiCodeBlock, UiText, type UiCodeToken } from '@deansu/ui'

const htmlSource: readonly UiCodeToken[] = [
  { text: '<' },
  { text: 'button', kind: 'keyword' },
  { text: ' ' },
  { text: 'class', kind: 'property' },
  { text: '=' },
  { text: '"button primary"', kind: 'string' },
  { text: '>Save</' },
  { text: 'button', kind: 'keyword' },
  { text: '>' },
]
</script>

<template>
  <ui-code-block class="analysis-preview" filename="index.html:8" :source="htmlSource">
    <template #footer>
      <div class="cascade-preview">
        <div class="cascade-result">
          <ui-text as="span" variant="label" tone="secondary"> Cascade example </ui-text>

          <div class="resolved-value">
            <span class="color-swatch" aria-hidden="true"></span>
            <code>color: #195fa3</code>
          </div>
        </div>

        <div class="declarations">
          <div class="declaration declaration--applied">
            <div class="declaration-header">
              <ui-text as="span" variant="label" class="applied-label">
                Applied declaration
              </ui-text>

              <ui-text as="span" variant="caption" tone="muted" class="source-location">
                theme.css:24
              </ui-text>
            </div>

            <div class="declaration-code">
              <code class="syntax-selector">.button.primary</code>
              <code><span class="syntax-property">color</span>: #195fa3;</code>
            </div>

            <ui-text as="span" variant="caption" tone="muted"> Specificity: 0,2,0 </ui-text>
          </div>

          <div class="declaration declaration--overridden">
            <div class="declaration-header">
              <ui-text as="span" variant="label" tone="secondary"> Overridden declaration </ui-text>

              <ui-text as="span" variant="caption" tone="muted" class="source-location">
                button.css:12
              </ui-text>
            </div>

            <div class="declaration-code">
              <code>.button</code>
              <code><s>color: #64748b;</s></code>
            </div>

            <ui-text as="span" variant="caption" tone="muted"> Specificity: 0,1,0 </ui-text>
          </div>
        </div>

        <div class="cascade-explanation">
          <ui-text as="span" variant="label" class="explanation-title">
            Why this declaration wins
          </ui-text>

          <ui-text variant="label" tone="secondary">
            Both rules match. With equal origin, importance and layer,
            <code>.button.primary</code> wins because it has higher specificity.
          </ui-text>
        </div>
      </div>
    </template>
  </ui-code-block>
</template>

<style scoped>
.analysis-preview {
  min-width: 0;
}

.cascade-preview {
  display: grid;
  gap: var(--deansu-space-16);
}

.cascade-result {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--deansu-space-8);
}

.resolved-value {
  display: inline-flex;
  align-items: center;
  gap: var(--deansu-space-8);
  color: var(--deansu-color-primary-text);
}

.color-swatch {
  flex-shrink: 0;
  width: var(--deansu-size-16);
  height: var(--deansu-size-16);
  border: var(--deansu-border-width-thin) solid var(--deansu-color-border);
  border-radius: var(--deansu-radius-sm);
  background-color: #195fa3;
}

.declarations {
  display: grid;
  gap: var(--deansu-space-8);
}

.declaration {
  display: grid;
  gap: var(--deansu-space-8);
  padding: var(--deansu-space-12) var(--deansu-space-16);
  border: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
  border-radius: var(--deansu-radius-md);
  background-color: var(--deansu-color-surface-recessed);
}

.declaration--applied {
  border-inline-start: var(--deansu-border-width-medium) solid var(--deansu-color-primary);
  background-color: color-mix(
    in srgb,
    var(--deansu-color-primary) 8%,
    var(--deansu-color-surface-recessed)
  );
}

.declaration-header {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--deansu-space-4) var(--deansu-space-12);
}

.applied-label {
  color: var(--deansu-color-primary-text);
  font-weight: var(--deansu-font-weight-medium);
}

.source-location {
  font-family: var(--deansu-font-family-code);
}

.declaration-code {
  display: grid;
  gap: var(--deansu-space-2);
}

.cascade-preview code {
  font-family: var(--deansu-font-family-code);
  font-size: var(--deansu-font-size-code);
  overflow-wrap: anywhere;
}

.syntax-selector {
  color: var(--deansu-color-syntax-selector);
}

.syntax-property {
  color: var(--deansu-color-syntax-property);
}

.declaration--overridden .declaration-code {
  color: var(--deansu-color-text-muted);
}

.cascade-explanation {
  display: grid;
  gap: var(--deansu-space-4);
  padding-top: var(--deansu-space-16);
  border-top: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
}

.explanation-title {
  font-weight: var(--deansu-font-weight-semibold);
}

.cascade-explanation code {
  color: var(--deansu-color-primary-text);
}
</style>
