export interface UiSidebarLink {
  readonly href: string
  readonly label: string
}

export interface UiSidebarGroup {
  readonly label: string
  readonly links: readonly UiSidebarLink[]
  readonly collapsible?: boolean
}

export interface UiSidebarProps {
  readonly groups: readonly UiSidebarGroup[]
  readonly navigationLabel?: string
  readonly currentHref?: string
}
