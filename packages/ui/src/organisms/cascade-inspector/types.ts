import type { UiCascadeDeclarationProps } from '../../molecules/cascade-declaration/types.js'

export interface UiCascadeSource {
  readonly documentUri: string
  readonly label: string
  readonly start: number
  readonly end: number
}

export interface UiCascadeInspectorDeclaration extends UiCascadeDeclarationProps {
  readonly id: string
  readonly source?: UiCascadeSource
  readonly context?: string
}

export interface UiCascadeInspectorProperty {
  readonly name: string
  readonly explanation?: string
  readonly declarations: readonly UiCascadeInspectorDeclaration[]
}

export interface UiCascadeInspectorTarget {
  readonly id: string
  readonly label: string
  readonly parentId?: string
  readonly source?: UiCascadeSource
  readonly properties: readonly UiCascadeInspectorProperty[]
}

export interface UiCascadeInspectorProps {
  readonly targets: readonly UiCascadeInspectorTarget[]
  readonly modelValue: string | null
  readonly disabled?: boolean
  readonly readOnly?: boolean
}
