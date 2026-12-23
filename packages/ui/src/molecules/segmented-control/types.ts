import type { UiIconName } from '../../atoms/icon/types.js'

export interface UiSegmentedControlOption<T extends string = string> {
  readonly value: T
  readonly label: string
  readonly icon?: UiIconName
}

export interface UiSegmentedControlProps<T extends string = string> {
  readonly modelValue: T
  readonly options: readonly UiSegmentedControlOption<T>[]
  readonly label: string
  readonly iconOnly?: boolean
  readonly disabled?: boolean
}
