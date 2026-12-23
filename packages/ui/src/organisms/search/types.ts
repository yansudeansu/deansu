export interface UiSearchResult {
  readonly id: string
  readonly title: string
  readonly description?: string
  readonly group?: string
}

export interface UiSearchProps {
  readonly modelValue: string
  readonly results: readonly UiSearchResult[]
  readonly label: string
  readonly placeholder?: string
  readonly emptyMessage?: string
  readonly shortcut?: boolean
}
