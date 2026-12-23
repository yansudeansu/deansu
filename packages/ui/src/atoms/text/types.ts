export type UiTextElement = 'p' | 'span'
export type UiTextVariant = 'body' | 'lead' | 'label' | 'caption' | 'code'
export type UiTextTone = 'default' | 'secondary' | 'muted'

export interface UiTextProps {
  readonly as?: UiTextElement
  readonly variant?: UiTextVariant
  readonly tone?: UiTextTone
}
