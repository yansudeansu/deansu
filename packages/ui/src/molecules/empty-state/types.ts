import type { UiHeadingLevel } from '../../atoms/heading/types.js'
import type { UiIconName } from '../../atoms/icon/types.js'

export interface UiEmptyStateProps {
  readonly heading: string
  readonly level: UiHeadingLevel
  readonly description?: string
  readonly icon?: UiIconName
}
