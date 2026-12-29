import type { UiButtonSize, UiButtonType, UiButtonVariant } from '../button/types.js'
import type { UiIconName } from '../icon/types.js'
import type { UiTooltipAlignment, UiTooltipPlacement } from '../tooltip/types.js'

export interface UiIconButtonProps {
  readonly icon: UiIconName
  readonly label: string
  readonly variant?: UiButtonVariant
  readonly size?: UiButtonSize
  readonly type?: UiButtonType
  readonly disabled?: boolean
  readonly tooltipPlacement?: UiTooltipPlacement
  readonly tooltipAlignment?: UiTooltipAlignment
}
