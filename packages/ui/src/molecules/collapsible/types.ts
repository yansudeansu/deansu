export type UiCollapsibleVariant = 'default' | 'compact'
export type UiCollapsibleIndicatorPosition = 'start' | 'end'

export interface UiCollapsibleProps {
  readonly summary?: string
  readonly name?: string
  readonly open?: boolean
  readonly variant?: UiCollapsibleVariant
  readonly indicatorPosition?: UiCollapsibleIndicatorPosition
}
