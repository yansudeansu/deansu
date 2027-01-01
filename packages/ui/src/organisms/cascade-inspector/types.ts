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

export interface UiCascadeEducationalReference {
  readonly id: string
  readonly label: string
  readonly url: string
  readonly topic?: string
  readonly providerLabel?: string
}

export interface UiCascadeInspectorNotice {
  readonly id: string
  readonly title: string
  readonly description: string
}

export interface UiCascadeValueOrigin {
  readonly id: string
  readonly name: string
  readonly label: string
  readonly value: string
  readonly source?: UiCascadeSource
}

export interface UiCascadeValueResolution {
  readonly value: string
  readonly origins: readonly UiCascadeValueOrigin[]
}

export interface UiCascadeInspectorProperty {
  readonly valueResolution?: UiCascadeValueResolution
  readonly name: string
  readonly explanation?: string
  readonly status?: string
  readonly summary?: string
  readonly details?: readonly string[]
  readonly references?: readonly UiCascadeEducationalReference[]
  readonly declarations: readonly UiCascadeInspectorDeclaration[]
}

export interface UiCascadeInspectorTarget {
  readonly id: string
  readonly label: string
  readonly parentId?: string
  readonly source?: UiCascadeSource
  readonly properties: readonly UiCascadeInspectorProperty[]
  readonly notices?: readonly UiCascadeInspectorNotice[]
}

export interface UiCascadeInspectorProps {
  readonly targets: readonly UiCascadeInspectorTarget[]
  readonly modelValue: string | null
  readonly disabled?: boolean
  readonly readOnly?: boolean
}
