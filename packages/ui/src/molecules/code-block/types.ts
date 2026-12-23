export type UiCodeTokenKind =
  | 'plain'
  | 'comment'
  | 'punctuation'
  | 'operator'
  | 'keyword'
  | 'selector'
  | 'property'
  | 'function'
  | 'variable'
  | 'string'
  | 'number'

export interface UiCodeToken {
  readonly text: string
  readonly kind?: UiCodeTokenKind
}

export interface UiCodeBlockProps {
  readonly source: string | readonly UiCodeToken[]
  readonly filename?: string
  readonly embedded?: boolean
}
