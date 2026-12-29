import type { UiHeadingLevel } from '../../atoms/heading/types.js'

export interface UiFindingSource {
  readonly documentUri: string
  readonly label: string
  readonly start?: number
  readonly end?: number
  readonly context?: string
  readonly excerpt?: string
}

export interface UiFindingSectionData {
  readonly id: string
  readonly label: string
  readonly count?: number
  readonly sources: readonly UiFindingSource[]
  readonly description?: string
}

export interface UiFinding {
  readonly id: string
  readonly label: string
  readonly summary?: string
  readonly monospace?: boolean
  readonly sections: readonly UiFindingSectionData[]
}

export interface UiFindingCategory {
  readonly id: string
  readonly label: string
  readonly findings: readonly UiFinding[]
}

export interface UiFindingsExplorerProps {
  readonly categories: readonly UiFindingCategory[]
  readonly level: UiHeadingLevel
  readonly disabled?: boolean
}
