export type UiTooltipPlacement = 'top' | 'bottom' | 'left' | 'right'
export type UiTooltipAlignment = 'start' | 'center' | 'end'

export interface UiTooltipProps {
  readonly text: string
  readonly placement?: UiTooltipPlacement
  readonly alignment?: UiTooltipAlignment
  readonly openDelay?: number
  readonly disabled?: boolean
  readonly decorative?: boolean
}
