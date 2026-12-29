export type UiCascadeDeclarationKind = 'leading' | 'lower' | 'neutral'

export interface UiCascadeDeclarationProps {
  readonly selector: string
  readonly property: string
  readonly value: string
  readonly reason: string
  readonly kind: UiCascadeDeclarationKind
  readonly specificity?: string
  readonly important?: boolean
}
