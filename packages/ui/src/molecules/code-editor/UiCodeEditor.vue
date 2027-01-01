<script setup lang="ts">
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import { indentOnInput, indentUnit } from '@codemirror/language'
import {
  Annotation,
  Compartment,
  EditorState,
  Transaction,
  type Extension,
} from '@codemirror/state'
import { EditorView, highlightActiveLineGutter, keymap, lineNumbers } from '@codemirror/view'
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { loadEditorLanguage } from './languages.js'
import { editorHighlighting, editorTheme } from './theme.js'
import type { UiCodeEditorLanguage, UiCodeEditorProps, UiCodeEditorSelection } from './types.js'

const props = withDefaults(defineProps<UiCodeEditorProps>(), {
  language: 'text',
  readOnly: false,
  wrap: false,
  fill: false,
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
  'selection-change': [selection: UiCodeEditorSelection]
}>()

const host = useTemplateRef<HTMLDivElement>('host')

const languageCompartment = new Compartment()
const settingsCompartment = new Compartment()
const externalUpdate = Annotation.define<boolean>()

let view: EditorView | undefined

let languageRevision = 0

async function updateLanguage(language: UiCodeEditorLanguage): Promise<void> {
  languageRevision += 1
  const revision = languageRevision
  const editor = view

  if (!editor) {
    return
  }

  editor.dispatch({
    effects: languageCompartment.reconfigure([]),
  })

  try {
    const extension = await loadEditorLanguage(language)

    if (view !== editor || revision !== languageRevision) {
      return
    }

    editor.dispatch({
      effects: languageCompartment.reconfigure(extension),
    })
  } catch {
    // Keep the source editable as plain text if language loading fails.
  }
}

function settingsExtension(): Extension {
  return [
    EditorState.readOnly.of(props.readOnly),
    EditorView.editable.of(!props.readOnly),
    EditorView.contentAttributes.of({
      role: 'textbox',
      'aria-label': props.label,
      'aria-multiline': 'true',
      'aria-readonly': String(props.readOnly),
      tabindex: '0',
      spellcheck: 'false',
      autocapitalize: 'off',
      autocorrect: 'off',
    }),
    props.wrap ? EditorView.lineWrapping : [],
  ]
}

onMounted(() => {
  if (!host.value) {
    return
  }

  view = new EditorView({
    parent: host.value,
    state: EditorState.create({
      doc: props.modelValue,
      extensions: [
        lineNumbers(),
        highlightActiveLineGutter(),
        history(),
        indentOnInput(),
        indentUnit.of('  '),
        EditorState.tabSize.of(2),
        keymap.of([...defaultKeymap, ...historyKeymap]),
        editorTheme,
        editorHighlighting,
        languageCompartment.of([]),
        settingsCompartment.of(settingsExtension()),
        EditorView.updateListener.of((update) => {
          if (update.transactions.some((transaction) => transaction.annotation(externalUpdate))) {
            return
          }

          const content = update.docChanged ? update.state.doc.toString() : props.modelValue

          if (update.docChanged) {
            emit('update:modelValue', content)
          }

          if (
            (update.selectionSet || update.docChanged) &&
            update.state.doc.eq(update.state.toText(content))
          ) {
            const { anchor, head } = update.state.selection.main

            emit('selection-change', {
              anchor: sourceOffset(content, anchor),
              head: sourceOffset(content, head),
              content,
              userInitiated:
                !update.docChanged &&
                update.transactions.some((transaction) => transaction.isUserEvent('select')),
            })
          }
        }),
      ],
    }),
  })

  void updateLanguage(props.language)
})

watch(
  () => props.modelValue,
  (value) => {
    if (!view) {
      return
    }

    const document = view.state.toText(value)

    if (view.state.doc.eq(document)) {
      return
    }

    view.dispatch({
      changes: {
        from: 0,
        to: view.state.doc.length,
        insert: document,
      },
      annotations: [externalUpdate.of(true), Transaction.addToHistory.of(false)],
    })
  },
)

watch(
  () => props.language,
  (language) => {
    void updateLanguage(language)
  },
)

watch(
  () => [props.label, props.readOnly, props.wrap],
  () => {
    view?.dispatch({
      effects: settingsCompartment.reconfigure(settingsExtension()),
    })
  },
)

onBeforeUnmount(() => {
  languageRevision += 1
  view?.destroy()
  view = undefined
})

function focus(): void {
  view?.focus()
}

function editorOffset(source: string, offset: number): number | undefined {
  if (
    !Number.isInteger(offset) ||
    offset < 0 ||
    offset > source.length ||
    (source[offset - 1] === '\r' && source[offset] === '\n')
  ) {
    return undefined
  }

  // CodeMirror counts each CRLF pair as a single line break.
  return offset - (source.slice(0, offset).match(/\r\n/g)?.length ?? 0)
}

/** Convert a CodeMirror offset to the original source offset. */
function sourceOffset(source: string, offset: number): number {
  let result = offset

  for (
    let lineBreak = source.indexOf('\r\n');
    lineBreak !== -1 && lineBreak < result;
    lineBreak = source.indexOf('\r\n', lineBreak + 2)
  ) {
    result += 1
  }

  return result
}

/** Select a UTF-16 range in modelValue with an exclusive end. */
function selectRange(start: number, end: number): void {
  if (!view || start > end) {
    return
  }

  const source = props.modelValue
  const anchor = editorOffset(source, start)
  const head = editorOffset(source, end)

  if (anchor === undefined || head === undefined || !view.state.doc.eq(view.state.toText(source))) {
    return
  }

  view.focus()

  view.dispatch({
    selection: { anchor, head },
    scrollIntoView: true,
    annotations: Transaction.addToHistory.of(false),
  })
}

defineExpose({ focus, selectRange })
</script>

<template>
  <div ref="host" class="ui-code-editor" :class="{ 'ui-code-editor--fill': fill }" />
</template>

<style scoped>
@layer deansu.components {
  .ui-code-editor--fill {
    --ui-code-editor-min-height: 100%;
    --ui-code-editor-max-height: 100%;

    height: 100%;
    min-width: 0;
    min-height: 0;
  }

  .ui-code-editor--fill :deep(.cm-editor) {
    box-sizing: border-box;
    height: 100%;
  }

  .ui-code-editor--fill :deep(.cm-scroller) {
    min-height: 0;
  }

  .ui-code-editor--fill :deep(.cm-content) {
    box-sizing: border-box;
  }
}
</style>
