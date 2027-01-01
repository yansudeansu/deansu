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

/** Selection offsets in the original UTF-16 source document. */
export interface UiCodeEditorSelection {
  readonly anchor: number
  readonly head: number
  readonly content: string

  /** Whether the selection originates from a user selection interaction. */
  readonly userInitiated?: boolean
}
