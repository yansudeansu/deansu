import type { iconPaths } from './paths.js'

export type UiIconName = keyof typeof iconPaths

export type UiIconSize = 'sm' | 'md' | 'lg'

export interface UiIconProps {
  readonly name: UiIconName
  readonly size?: UiIconSize
}
