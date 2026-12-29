import type { UiHeadingLevel } from '../../atoms/heading/types.js'
import type { UiCodeEditorLanguage } from '../../molecules/code-editor/types.js'

export interface UiSourceEditorFile {
  readonly id: number
  readonly label: string
  readonly content: string
  readonly language: UiCodeEditorLanguage
}

export interface UiSourceEditorProps {
  readonly files: readonly UiSourceEditorFile[]
  readonly modelValue: number | null
  readonly heading: string
  readonly level: UiHeadingLevel
  readonly readOnly?: boolean
  readonly wrap?: boolean
}
