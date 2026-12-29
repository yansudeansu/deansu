export type UiSeverity = 'error' | 'warning' | 'info' | 'hint'

export type UiSeverityIndicatorVariant = 'label' | 'count' | 'icon'

export interface UiSeverityIndicatorProps {
  readonly severity: UiSeverity
  /** Complete label, including the count when using the count variant. */
  readonly label: string
  readonly variant?: UiSeverityIndicatorVariant
  readonly count?: number
  /** Hide redundant indicator content from assistive technology. */
  readonly decorative?: boolean
}
