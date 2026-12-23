export interface UiFeatureGridItem {
  readonly title: string
  readonly description: string
}

export interface UiFeatureGridProps {
  readonly title: string
  readonly features: readonly UiFeatureGridItem[]
}
