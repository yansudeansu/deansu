export type UiTooltipPlacement = 'top' | 'bottom'

export interface UiTooltipProps {
  readonly text: string
  readonly placement?: UiTooltipPlacement
  readonly openDelay?: number
  readonly disabled?: boolean
  readonly decorative?: boolean
}
