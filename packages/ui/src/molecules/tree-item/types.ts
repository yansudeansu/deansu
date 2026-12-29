import type { UiIconName } from '../../atoms/icon/types.js'

export interface UiTreeItemProps {
  readonly label: string
  readonly icon?: UiIconName
  readonly expandedIcon?: UiIconName
  readonly expandable?: boolean
  readonly selected?: boolean
  readonly expanded?: boolean
}
