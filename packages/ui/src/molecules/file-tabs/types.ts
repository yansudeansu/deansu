export interface UiFileTab {
  /** Stable identity independent of the displayed filename. */
  readonly id: number

  /** Filename displayed in the tab. */
  readonly label: string

  /** Whether the user may request removal of this file. */
  readonly closable?: boolean

  /** Whether the user may request renaming of this file. */
  readonly renamable?: boolean
}

export interface UiFileTabsProps {
  /** Identity of the currently selected file. */
  readonly modelValue: number | null

  /** Whether the tabs fill the available container height. */
  readonly fill?: boolean

  /** Files in their displayed order. */
  readonly files: readonly UiFileTab[]

  /** Accessible name of the tab list. */
  readonly label: string

  /** Return an error message when a proposed filename is invalid. */
  readonly validateRename?: (id: number, name: string) => string | undefined
}
