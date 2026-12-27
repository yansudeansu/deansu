import type { UiHeadingProps } from '../../atoms/heading/types.js'

export interface UiHeadingAnchorProps extends UiHeadingProps {
  readonly id: string
  readonly href: string
  readonly label: string
  readonly iconOnly?: boolean
}
