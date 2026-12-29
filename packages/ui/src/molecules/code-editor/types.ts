export type UiCodeEditorLanguage =
  'text' | 'html' | 'css' | 'javascript' | 'jsx' | 'typescript' | 'tsx' | 'vue' | 'svelte'

export interface UiCodeEditorProps {
  readonly modelValue: string
  readonly label: string
  readonly language?: UiCodeEditorLanguage
  readonly readOnly?: boolean
  readonly wrap?: boolean

  /** Fill a container with a defined height and scroll internally. */
  readonly fill?: boolean
}
