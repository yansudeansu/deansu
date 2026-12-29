import type { UiHeadingLevel } from '../../atoms/heading/types.js'
import type { UiSegmentedControlOption } from '../../molecules/segmented-control/types.js'

export interface UiInspectorPanelProps<T extends string = string> {
  readonly heading: string
  readonly level: UiHeadingLevel
  readonly modelValue: T
  readonly options: readonly UiSegmentedControlOption<T>[]
  readonly label: string
  readonly status?: string
  readonly busy?: boolean
}
