import './UiFileTabs.stories.css'
import {
  UiButton,
  UiDialog,
  UiEmptyState,
  UiFileTabs,
  UiIconButton,
  type UiFileTab,
  type UiFileTabsProps,
} from '@deansu/ui'
import { UiCodeEditor } from '@deansu/ui/editor'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn, waitFor } from 'storybook/test'
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'

interface FileTabsStoryArgs extends UiFileTabsProps {
  readonly allowEmpty?: boolean
  readonly editor?: boolean
  readonly narrow?: boolean
  readonly 'onUpdate:modelValue'?: (value: number) => void
  readonly onRename?: (id: number) => void
}

const stylesheetFiles: readonly UiFileTab[] = [
  { id: 1, label: 'tokens.css' },
  { id: 2, label: 'global.css' },
  { id: 3, label: 'buttons.css' },
]

const overflowFiles: readonly UiFileTab[] = [
  ...stylesheetFiles,
  { id: 4, label: 'layout.css' },
  { id: 5, label: 'typography.css' },
  { id: 6, label: 'forms.css' },
  { id: 7, label: 'utilities.css' },
  { id: 8, label: 'overrides.css' },
]

function createDocuments(): Record<number, string> {
  return {
    1: `:root {
  --color-primary: #195fa3;
  --color-secondary: #505e70;
  --radius: 8px;
}`,
    2: `* {
  box-sizing: border-box;
}

body {
  margin: 0;
  padding: 24px;
  font-family: system-ui, sans-serif;
}`,
    3: `.button {
  padding: 10px 16px;
  border: 0;
  border-radius: var(--radius);
  background-color: var(--color-secondary);
  color: white;
}

.button.primary {
  background-color: var(--color-primary);
}`,
  }
}

const meta = {
  title: 'Molecules/File Tabs',
  component: UiFileTabs,
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Accessible file tabs with keyboard navigation, horizontal scrolling and persistent panels. File contents and management actions are supplied through slots.',
      },
    },
  },
  args: {
    modelValue: 1,
    files: stylesheetFiles,
    label: 'Stylesheets',
    editor: false,
    narrow: false,
    'onUpdate:modelValue': fn(),
    onRename: fn(),
  },
  argTypes: {
    modelValue: {
      control: 'number',
      description: 'Identity of the selected file.',
    },
    files: {
      control: 'object',
      description: 'Ordered files with stable identities and display labels.',
    },
    label: {
      control: 'text',
      description: 'Accessible name of the tab list.',
    },
    editor: {
      control: 'boolean',
      description: 'Render a code editor inside each file panel.',
      table: {
        category: 'Story',
      },
    },
    narrow: {
      control: 'boolean',
      description: 'Constrain the available width to demonstrate overflow.',
      table: {
        category: 'Story',
      },
    },
    'onUpdate:modelValue': {
      control: false,
    },
    onRename: {
      control: false,
    },
  },
  render: (args) => ({
    components: { UiButton, UiDialog, UiEmptyState, UiFileTabs, UiIconButton, UiCodeEditor },
    setup() {
      const selection = ref(args.modelValue)
      const files = ref<readonly UiFileTab[]>([...args.files])
      const documents = ref(createDocuments())

      const tabs = useTemplateRef<InstanceType<typeof UiFileTabs>>('tabs')
      const pendingRemoval = ref<UiFileTab | null>(null)
      const addButton = useTemplateRef<HTMLElement>('addButton')

      let nextFileId = Math.max(0, ...args.files.map((file) => file.id)) + 1

      const displayFiles = computed(() =>
        files.value.map((file) => ({
          ...file,
          closable: args.allowEmpty || files.value.length > 1,
          renamable: true,
        })),
      )

      function validateRename(id: number, name: string): string | undefined {
        if (!/^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*\.css$/.test(name)) {
          return 'Enter a valid CSS filename.'
        }

        if (
          files.value.some(
            (file) => file.id !== id && file.label.toLowerCase() === name.toLowerCase(),
          )
        ) {
          return 'A file with this name already exists.'
        }

        return undefined
      }

      function commitRename(id: number, name: string): void {
        if (validateRename(id, name)) {
          return
        }

        files.value = files.value.map((file) => (file.id === id ? { ...file, label: name } : file))
      }

      function removeFile(id: number): void {
        const current = files.value
        const index = current.findIndex((file) => file.id === id)

        if (index === -1 || (!args.allowEmpty && current.length <= 1)) {
          return
        }

        const remaining = current.filter((file) => file.id !== id)
        const neighbour = remaining[index] ?? remaining[index - 1]

        files.value = remaining
        Reflect.deleteProperty(documents.value, id)

        if (selection.value === id) {
          if (neighbour) {
            selectFile(neighbour.id)
          } else {
            selection.value = null
          }
        }

        void nextTick(() => {
          if (selection.value === null) {
            addButton.value?.querySelector('button')?.focus()
          } else {
            tabs.value?.focusFile(selection.value)
          }
        })
      }

      function requestClose(id: number): void {
        const file = files.value.find((item) => item.id === id)

        if (!file || (!args.allowEmpty && files.value.length <= 1)) {
          return
        }

        if (!documents.value[id]) {
          removeFile(id)
          return
        }

        pendingRemoval.value = file
      }

      function cancelRemoval(): void {
        pendingRemoval.value = null

        void nextTick(() => {
          tabs.value?.focusFile(selection.value)
        })
      }

      function confirmRemoval(): void {
        const file = pendingRemoval.value

        pendingRemoval.value = null

        if (file) {
          removeFile(file.id)
        }
      }

      watch(
        () => args.modelValue,
        (value) => {
          selection.value = value
        },
      )

      watch(
        () => args.files,
        (value) => {
          files.value = [...value]
          nextFileId = Math.max(nextFileId, ...value.map((file) => file.id + 1))

          if (!value.some((file) => file.id === selection.value)) {
            selection.value = value[0]?.id ?? null
          }
        },
      )

      function selectFile(value: number): void {
        selection.value = value
        args['onUpdate:modelValue']?.(value)
      }

      function addFile(): void {
        let id = nextFileId
        nextFileId += 1

        while (validateRename(id, `stylesheet-${id}.css`)) {
          id = nextFileId
          nextFileId += 1
        }

        const file: UiFileTab = {
          id,
          label: `stylesheet-${id}.css`,
        }

        documents.value[id] = ''
        files.value = [...files.value, file]

        selectFile(id)

        void nextTick(() => {
          const added = displayFiles.value.find((item) => item.id === id)

          if (added) {
            tabs.value?.requestRename(added)
          }
        })
      }

      function renameFile(id: number): void {
        args.onRename?.(id)
      }

      return {
        args,
        displayFiles,
        documents,
        selection,
        selectFile,
        addFile,
        renameFile,
        validateRename,
        commitRename,
        requestClose,
        pendingRemoval,
        cancelRemoval,
        confirmRemoval,
      }
    },
    template: `
      <div
        class="file-tabs-story"
        :class="{
          'file-tabs-story--narrow': args.narrow,
          'file-tabs-story--fill': args.fill,
        }"
      >
        <ui-file-tabs
          ref="tabs"
          :model-value="selection"
          :files="displayFiles"
          :label="args.label"
          :fill="args.fill ?? false"
          :validate-rename="validateRename"
          @update:model-value="selectFile"
          @rename="renameFile"
          @commit-rename="commitRename"
          @close="requestClose"
        >
          <template #actions>
            <div ref="addButton">
              <ui-icon-button
                icon="plus"
                label="Add stylesheet"
                size="sm"
                @click="addFile"
              />
            </div>
          </template>

          <template #empty>
            <ui-empty-state
              heading="No open files"
              :level="2"
              description="Add a stylesheet to begin editing."
              icon="file"
            />
          </template>

          <template #default="{ file }">
            <div v-if="args.editor" class="file-tabs-story__editor">
              <ui-code-editor
                v-model="documents[file.id]"
                :label="file.label"
                language="css"
                fill
              />
            </div>

            <div v-else class="file-tabs-story__content">
              {{ file.label }}
            </div>
          </template>
        </ui-file-tabs>

        <ui-dialog
          :open="pendingRemoval !== null"
          :heading="pendingRemoval ? 'Remove ' + pendingRemoval.label + '?' : 'Remove stylesheet'"
          description="This file and its contents will be permanently removed."
          @update:open="cancelRemoval"
        >
          <template #actions>
            <ui-button variant="secondary" @click="cancelRemoval">
              Cancel
            </ui-button>

            <ui-button @click="confirmRemoval">
              Remove file
            </ui-button>
          </template>
        </ui-dialog>
      </div>
    `,
  }),
} satisfies Meta<FileTabsStoryArgs>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, userEvent, args }) => {
    const tokens = canvas.getByRole('tab', { name: 'tokens.css' })
    const buttons = canvas.getByRole('tab', { name: 'buttons.css' })

    await expect(tokens).toHaveAttribute('aria-selected', 'true')
    await expect(buttons).toHaveAttribute('aria-selected', 'false')

    await userEvent.click(buttons)

    await expect(buttons).toHaveAttribute('aria-selected', 'true')
    await expect(tokens).toHaveAttribute('aria-selected', 'false')

    await expect(canvas.getByRole('tabpanel', { name: 'buttons.css' })).toBeVisible()

    await expect(args['onUpdate:modelValue']).toHaveBeenLastCalledWith(3)
  },
}

export const SingleFile: Story = {
  args: {
    files: [{ id: 1, label: 'styles.css' }],
  },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getAllByRole('tab')).toHaveLength(1)

    await userEvent.click(canvas.getByRole('button', { name: 'Add stylesheet' }))

    const input = await canvas.findByRole('textbox', {
      name: 'Rename stylesheet-2.css',
    })

    await expect(input).toHaveFocus()
    await userEvent.keyboard('layout{Enter}')

    await expect(canvas.getAllByRole('tab')).toHaveLength(2)

    await expect(canvas.getByRole('tab', { name: 'layout.css' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
  },
}

export const WithEditor: Story = {
  args: {
    editor: true,
  },
}

export const Overflow: Story = {
  args: {
    files: overflowFiles,
    narrow: true,
  },
  play: async ({ canvas, userEvent }) => {
    const list = canvas.getByRole('tablist', { name: 'Stylesheets' })
    const first = canvas.getByRole('tab', { name: 'tokens.css' })
    const last = canvas.getByRole('tab', { name: 'overrides.css' })
    const add = canvas.getByRole('button', { name: 'Add stylesheet' })

    const bounds = list.getBoundingClientRect()
    const plus = add.getBoundingClientRect()

    await expect(plus.top).toBeLessThan(bounds.bottom)
    await expect(plus.bottom).toBeGreaterThan(bounds.top)

    await waitFor(async () => {
      await expect(list.scrollWidth).toBeGreaterThan(list.clientWidth)
    })

    first.focus()

    await userEvent.keyboard('{End}')

    await expect(last).toHaveFocus()
    await expect(last).toHaveAttribute('aria-selected', 'true')

    await waitFor(async () => {
      const listBounds = list.getBoundingClientRect()
      const tabBounds = last.getBoundingClientRect()

      await expect(tabBounds.right).toBeLessThanOrEqual(listBounds.right + 1)
      await expect(tabBounds.left).toBeGreaterThanOrEqual(listBounds.left - 1)
    })

    await userEvent.keyboard('{Home}')

    await expect(first).toHaveFocus()

    await waitFor(async () => {
      await expect(list.scrollLeft).toBeLessThanOrEqual(1)
    })
  },
}

export const KeyboardNavigation: Story = {
  tags: ['!autodocs'],
  play: async ({ canvas, userEvent }) => {
    const first = canvas.getByRole('tab', { name: 'tokens.css' })
    const second = canvas.getByRole('tab', { name: 'global.css' })
    const last = canvas.getByRole('tab', { name: 'buttons.css' })

    first.focus()

    await userEvent.keyboard('{ArrowRight}')

    await expect(second).toHaveFocus()
    await expect(second).toHaveAttribute('aria-selected', 'true')

    await userEvent.keyboard('{End}')

    await expect(last).toHaveFocus()
    await expect(last).toHaveAttribute('aria-selected', 'true')

    await userEvent.keyboard('{ArrowRight}')

    await expect(first).toHaveFocus()

    await userEvent.keyboard('{ArrowLeft}')

    await expect(last).toHaveFocus()

    await userEvent.keyboard('{Home}')

    await expect(first).toHaveFocus()
    await expect(first).toHaveAttribute('aria-selected', 'true')

    await userEvent.keyboard('{Tab}')

    await expect(canvas.getByRole('button', { name: 'Add stylesheet' })).toHaveFocus()
  },
}

export const EditorState: Story = {
  tags: ['!autodocs'],
  args: {
    editor: true,
  },
  play: async ({ canvas, userEvent }) => {
    const add = canvas.getByRole('button', { name: 'Add stylesheet' })

    await userEvent.click(add)

    await expect(
      await canvas.findByRole('textbox', {
        name: 'Rename stylesheet-4.css',
      }),
    ).toHaveFocus()

    await userEvent.keyboard('{Enter}')

    const editor = canvas.getByRole('textbox', {
      name: 'stylesheet-4.css',
    })

    await userEvent.click(editor)
    await userEvent.keyboard('body')

    await expect(editor).toHaveTextContent('body')

    await userEvent.click(canvas.getByRole('tab', { name: 'tokens.css' }))

    await expect(canvas.getByRole('textbox', { name: 'tokens.css' })).toHaveTextContent(
      '--color-primary',
    )

    await userEvent.click(canvas.getByRole('tab', { name: 'stylesheet-4.css' }))

    const restored = canvas.getByRole('textbox', {
      name: 'stylesheet-4.css',
    })

    await expect(restored).toBe(editor)
    await expect(restored).toHaveTextContent('body')
  },
}

export const RenameFile: Story = {
  tags: ['!autodocs'],
  play: async ({ canvas, userEvent }) => {
    const tab = canvas.getByRole('tab', { name: 'tokens.css' })

    tab.focus()

    await userEvent.keyboard('{F2}')

    const input = await canvas.findByRole<HTMLInputElement>('textbox', {
      name: 'Rename tokens.css',
    })

    await expect(input).toHaveFocus()
    await expect(input).toHaveValue('tokens.css')

    await expect(input.selectionStart).toBe(0)
    await expect(input.selectionEnd).toBe(6)

    await userEvent.clear(input)
    await userEvent.type(input, 'variables.css')
    await userEvent.keyboard('{Enter}')

    const renamed = await canvas.findByRole('tab', {
      name: 'variables.css',
    })

    await expect(renamed).toHaveFocus()
    await expect(renamed).toHaveAttribute('aria-selected', 'true')

    await expect(canvas.queryByRole('tab', { name: 'tokens.css' })).not.toBeInTheDocument()
  },
}

export const CancelRename: Story = {
  tags: ['!autodocs'],
  play: async ({ canvas, userEvent }) => {
    const tab = canvas.getByRole('tab', { name: 'tokens.css' })

    await userEvent.dblClick(tab)

    const input = await canvas.findByRole('textbox', {
      name: 'Rename tokens.css',
    })

    await userEvent.clear(input)
    await userEvent.type(input, 'temporary.css')
    await userEvent.keyboard('{Escape}')

    await expect(tab).toHaveFocus()
    await expect(tab).toHaveTextContent('tokens.css')

    await expect(
      canvas.queryByRole('textbox', { name: 'Rename tokens.css' }),
    ).not.toBeInTheDocument()
  },
}

export const FilenameValidation: Story = {
  tags: ['!autodocs'],
  play: async ({ canvas, userEvent }) => {
    await userEvent.dblClick(canvas.getByRole('tab', { name: 'tokens.css' }))

    const input = await canvas.findByRole('textbox', {
      name: 'Rename tokens.css',
    })

    await userEvent.clear(input)
    await userEvent.keyboard('{Enter}')

    await expect(canvas.getByRole('alert')).toHaveTextContent('Enter a filename.')

    await userEvent.type(input, 'global.css')
    await userEvent.keyboard('{Enter}')

    await expect(canvas.getByRole('alert')).toHaveTextContent(
      'A file with this name already exists.',
    )

    await expect(input).toHaveAttribute('aria-invalid', 'true')
    await expect(input).toHaveFocus()

    await userEvent.clear(input)
    await userEvent.type(input, 'variables.scss')
    await userEvent.keyboard('{Enter}')

    await expect(canvas.getByRole('alert')).toHaveTextContent('Enter a valid CSS filename.')

    await userEvent.clear(input)
    await userEvent.type(input, 'variables.css')

    await userEvent.keyboard('{Enter}')

    await expect(canvas.getByRole('tab', { name: 'variables.css' })).toHaveFocus()

    await expect(canvas.queryByRole('alert')).not.toBeInTheDocument()
  },
}

export const RemoveEmptyFile: Story = {
  tags: ['!autodocs'],
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Add stylesheet' }))

    await expect(
      await canvas.findByRole('textbox', {
        name: 'Rename stylesheet-4.css',
      }),
    ).toHaveFocus()

    await userEvent.keyboard('{Escape}')

    await expect(canvas.getAllByRole('tab')).toHaveLength(4)

    const tab = canvas.getByRole('tab', {
      name: 'stylesheet-4.css',
    })

    const close = tab.querySelector<HTMLElement>('.ui-file-tabs__close')

    if (!close) {
      throw new Error('Missing close shortcut')
    }

    await userEvent.click(close)

    await expect(canvas.getAllByRole('tab')).toHaveLength(3)
    await expect(canvas.queryByRole('dialog')).not.toBeInTheDocument()

    const previous = canvas.getByRole('tab', {
      name: 'buttons.css',
    })

    await expect(previous).toHaveAttribute('aria-selected', 'true')
    await expect(previous).toHaveFocus()
  },
}

export const ConfirmRemoval: Story = {
  tags: ['!autodocs'],
  play: async ({ canvas, userEvent }) => {
    const tab = canvas.getByRole('tab', { name: 'tokens.css' })

    tab.focus()

    await userEvent.keyboard('{Delete}')

    const dialog = await canvas.findByRole('dialog', {
      name: 'Remove tokens.css?',
    })

    await expect(dialog).toBeVisible()
    await expect(canvas.getByRole('button', { name: 'Cancel' })).toHaveFocus()
    await expect(dialog).toHaveTextContent('Remove tokens.css?')

    await userEvent.click(canvas.getByRole('button', { name: 'Cancel' }))

    await expect(dialog).not.toBeVisible()
    await expect(tab).toHaveFocus()
    await expect(canvas.getAllByRole('tab')).toHaveLength(3)

    await userEvent.keyboard('{Delete}')

    await userEvent.click(await canvas.findByRole('button', { name: 'Remove file' }))

    await expect(canvas.queryByRole('tab', { name: 'tokens.css' })).not.toBeInTheDocument()

    const next = canvas.getByRole('tab', { name: 'global.css' })

    await expect(next).toHaveAttribute('aria-selected', 'true')
    await expect(next).toHaveFocus()
  },
}

export const RemoveInactiveFile: Story = {
  tags: ['!autodocs'],
  play: async ({ canvas, userEvent }) => {
    const inactive = canvas.getByRole('tab', { name: 'buttons.css' })
    const shortcut = inactive.querySelector<HTMLElement>('.ui-file-tabs__close')

    if (!shortcut) {
      throw new Error('Missing close shortcut for buttons.css')
    }

    await userEvent.click(shortcut)

    await userEvent.click(await canvas.findByRole('button', { name: 'Remove file' }))

    const active = canvas.getByRole('tab', { name: 'tokens.css' })

    await expect(active).toHaveAttribute('aria-selected', 'true')
    await expect(active).toHaveFocus()
    await expect(canvas.getAllByRole('tab')).toHaveLength(2)
  },
}

export const FinalStylesheet: Story = {
  args: {
    files: [{ id: 1, label: 'styles.css' }],
  },
  play: async ({ canvas, userEvent }) => {
    const tab = canvas.getByRole('tab', { name: 'styles.css' })

    await expect(
      canvas.queryByRole('button', { name: 'Remove styles.css' }),
    ).not.toBeInTheDocument()

    tab.focus()

    await userEvent.keyboard('{Delete}')

    await expect(canvas.getAllByRole('tab')).toHaveLength(1)

    await expect(tab.querySelector('.ui-file-tabs__close')).toBeNull()

    await expect(canvas.queryByRole('button', { name: 'Rename styles.css' })).toBeNull()

    await userEvent.keyboard('{F2}')

    await expect(
      await canvas.findByRole('textbox', {
        name: 'Rename styles.css',
      }),
    ).toHaveFocus()

    await userEvent.keyboard('{Escape}')
  },
}

export const Empty: Story = {
  args: {
    files: [],
    modelValue: null,
    allowEmpty: true,
    fill: true,
  },
}

export const FullHeight: Story = {
  args: {
    editor: true,
    fill: true,
  },
}

export const CloseFinalTab: Story = {
  tags: ['!autodocs'],
  args: {
    files: [{ id: 4, label: 'styles.css' }],
    modelValue: 4,
    allowEmpty: true,
    fill: true,
  },
  play: async ({ canvas, userEvent }) => {
    const tab = canvas.getByRole('tab', { name: 'styles.css' })

    tab.focus()
    await userEvent.keyboard('{Delete}')

    await expect(canvas.queryByRole('tablist')).not.toBeInTheDocument()
    await expect(canvas.getByText('No open files')).toBeVisible()
    await expect(canvas.getByRole('button', { name: 'Add stylesheet' })).toHaveFocus()
  },
}
