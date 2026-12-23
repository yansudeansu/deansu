export type UiLinkVariant = 'text' | 'primary'

export interface UiLinkProps {
  readonly href: string
  readonly variant?: UiLinkVariant
}
