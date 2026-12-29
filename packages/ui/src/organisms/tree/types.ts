import type { UiIconName } from '../../atoms/icon/types.js'

export interface UiTreeNode {
  readonly id: string
  readonly label: string
  readonly icon?: UiIconName
  readonly expandedIcon?: UiIconName
  readonly children?: readonly UiTreeNode[]
}

export interface UiTreeProps {
  readonly nodes: readonly UiTreeNode[]
  readonly modelValue: string | null
  readonly expanded: readonly string[]
  readonly label: string
}
