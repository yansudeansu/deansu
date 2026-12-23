export interface UiHeaderLink {
  readonly href: string
  readonly label: string
}

export interface UiHeaderProps {
  readonly links?: readonly UiHeaderLink[]
  readonly navigationLabel?: string
}
