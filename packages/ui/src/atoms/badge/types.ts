export type UiBadgeVariant =
  'neutral' | 'primary' | 'secondary' | 'success' | 'info' | 'warning' | 'error'

export interface UiBadgeProps {
  readonly variant?: UiBadgeVariant
  readonly monospace?: boolean
}
