export type UiGraphTone = 'neutral' | 'primary' | 'success' | 'information' | 'warning' | 'error'

export interface UiGraphNode {
  readonly id: string
  readonly label: string
  readonly description?: string
  readonly tone?: UiGraphTone
  readonly group?: string
}

export interface UiGraphEdge {
  readonly id: string
  readonly source: string
  readonly target: string
  readonly label: string
  readonly tone?: UiGraphTone
  readonly directed?: boolean
  readonly dashed?: boolean
}

export interface UiGraphPoint {
  readonly x: number
  readonly y: number
}

export interface UiGraphSize {
  readonly width: number
  readonly height: number
}

export interface UiGraphViewport extends UiGraphPoint {
  readonly scale: number
}
