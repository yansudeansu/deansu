export type UiButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger'

export type UiButtonSize = 'sm' | 'md' | 'lg'

export type UiButtonType = 'button' | 'submit' | 'reset'

export interface UiButtonProps {
  readonly variant?: UiButtonVariant
  readonly size?: UiButtonSize
  readonly type?: UiButtonType
  readonly disabled?: boolean
  readonly iconOnly?: boolean
}
