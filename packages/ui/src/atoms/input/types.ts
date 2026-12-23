export type UiInputType = 'text' | 'search' | 'email' | 'password' | 'tel' | 'url'

export interface UiInputProps {
  readonly modelValue: string
  readonly type?: UiInputType
  readonly disabled?: boolean
}
