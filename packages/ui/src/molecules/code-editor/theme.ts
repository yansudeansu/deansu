import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { EditorView } from '@codemirror/view'
import { tags } from '@lezer/highlight'

export const editorTheme = EditorView.theme({
  '&': {
    width: '100%',
    minWidth: '0',
    border: 'var(--deansu-border-width-thin) solid var(--deansu-color-border)',
    borderRadius: 'var(--deansu-radius-md)',
    backgroundColor: 'var(--deansu-color-code-background)',
    color: 'var(--deansu-color-syntax-plain)',
    fontSize: 'var(--deansu-font-size-code)',
  },

  '&.cm-focused': {
    outline: 'var(--deansu-focus-outline-width) solid var(--deansu-color-focus)',
    outlineOffset: 'var(--deansu-focus-outline-offset)',
  },

  '.cm-scroller': {
    backgroundColor: 'var(--deansu-color-code-background)',
    maxHeight: 'var(--ui-code-editor-max-height, 32rem)',
    overflow: 'auto',
    fontFamily: 'var(--deansu-font-family-code)',
    lineHeight: 'var(--deansu-line-height-relaxed)',
  },

  '.cm-content': {
    minHeight: 'var(--ui-code-editor-min-height, 12rem)',
    paddingBlock: 'var(--deansu-space-12)',
    caretColor: 'var(--deansu-color-text)',
  },

  '.cm-line': {
    paddingInline: 'var(--deansu-space-12)',
  },

  '.cm-gutters': {
    backgroundColor: 'var(--deansu-color-code-background)',
    color: 'var(--deansu-color-text-muted)',
    borderInlineEnd: 'var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle)',
  },

  '.cm-lineNumbers .cm-gutterElement': {
    paddingInline: 'var(--deansu-space-12)',
  },

  '.cm-activeLineGutter': {
    backgroundColor: 'var(--deansu-color-surface-active)',
    color: 'var(--deansu-color-text)',
  },

  '.cm-content::selection, .cm-content ::selection': {
    backgroundColor: 'var(--deansu-color-selection-background)',
    color: 'var(--deansu-color-selection-text)',
  },

  '.cm-cursor': {
    borderInlineStartColor: 'var(--deansu-color-text)',
  },
})

export const editorHighlighting = syntaxHighlighting(
  HighlightStyle.define([
    {
      tag: tags.comment,
      color: 'var(--deansu-color-syntax-comment)',
    },
    {
      tag: [tags.punctuation, tags.bracket],
      color: 'var(--deansu-color-syntax-punctuation)',
    },
    {
      tag: tags.operator,
      color: 'var(--deansu-color-syntax-operator)',
    },
    {
      tag: [tags.keyword, tags.tagName, tags.bool, tags.atom],
      color: 'var(--deansu-color-syntax-keyword)',
    },
    {
      tag: [tags.className, tags.typeName],
      color: 'var(--deansu-color-syntax-selector)',
    },
    {
      tag: [tags.propertyName, tags.attributeName],
      color: 'var(--deansu-color-syntax-property)',
    },
    {
      tag: [tags.function(tags.variableName), tags.function(tags.propertyName)],
      color: 'var(--deansu-color-syntax-function)',
    },
    {
      tag: tags.variableName,
      color: 'var(--deansu-color-syntax-variable)',
    },
    {
      tag: [tags.string, tags.attributeValue],
      color: 'var(--deansu-color-syntax-string)',
    },
    {
      tag: tags.number,
      color: 'var(--deansu-color-syntax-number)',
    },
  ]),
)
