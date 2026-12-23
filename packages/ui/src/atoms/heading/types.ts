export type UiHeadingLevel = 1 | 2 | 3 | 4 | 5 | 6
export type UiHeadingVariant = 'default' | 'display'

export interface UiHeadingProps {
  readonly level: UiHeadingLevel
  readonly variant?: UiHeadingVariant
}
