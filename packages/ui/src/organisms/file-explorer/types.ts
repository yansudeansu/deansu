import type { UiHeadingLevel } from '../../atoms/heading/types.js'
import type { UiTreeProps } from '../tree/types.js'

export type UiFileTreeNode =
  | {
      readonly id: string
      readonly label: string
      readonly kind: 'file'
    }
  | {
      readonly id: string
      readonly label: string
      readonly kind: 'folder'
      readonly children: readonly UiFileTreeNode[]
    }

export interface UiFileExplorerProps extends Omit<UiTreeProps, 'nodes'> {
  readonly nodes: readonly UiFileTreeNode[]
  readonly level: UiHeadingLevel
}
