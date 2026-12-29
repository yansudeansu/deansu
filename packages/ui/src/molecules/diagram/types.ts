export type UiDiagramStatus = 'loading' | 'ready' | 'unavailable'

export interface UiDiagramProps {
  readonly status: UiDiagramStatus
  readonly src?: string
  readonly alt: string
}
