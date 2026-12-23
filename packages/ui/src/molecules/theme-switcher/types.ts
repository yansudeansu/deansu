export type UiThemePreference = 'system' | 'light' | 'dark'

export interface UiThemeSwitcherProps {
  readonly modelValue: UiThemePreference
  readonly label?: string
  readonly iconOnly?: boolean
  readonly disabled?: boolean
}
