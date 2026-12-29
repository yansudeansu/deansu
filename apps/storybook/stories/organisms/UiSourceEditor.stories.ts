import './UiSourceEditor.stories.css'
import { UiButton } from '@deansu/ui'
import {
  UiSourceEditor,
  type UiSourceEditorFile,
  type UiSourceEditorProps,
} from '@deansu/ui/editor'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import { computed, nextTick, ref, useTemplateRef } from 'vue'

const workspace: readonly UiSourceEditorFile[] = [
  {
    id: 1,
    label: 'App.vue',
    language: 'vue',
    content: `<script setup lang="ts">
import Card from './Card.vue'
</script>

<template>
  <Card title="Welcome" />
</template>`,
  },
  {
    id: 2,
    label: 'Card.vue',
    language: 'vue',
    content: `<script setup lang="ts">
defineProps<{ title: string }>()
</script>

<template>
  <article class="card">
    <h2>{{ title }}</h2>
  </article>
</template>

<style scoped>
.card {
  padding: 1rem;
}
</style>`,
  },
  {
    id: 3,
    label: 'theme.ts',
    language: 'typescript',
    content: `export const theme = {
  spacing: '1rem',
  radius: '8px',
} as const`,
  },
  {
    id: 4,
    label: 'global.css',
    language: 'css',
    content: `:root {
  --card-spacing: 1rem;
}

.card {
  padding: var(--card-spacing);
}`,
  },
]

const meta = {
  title: 'Organisms/Source Editor',
  component: UiSourceEditor,
  parameters: {
    layout: 'padded',
  },
  args: {
    heading: 'Source editor',
    level: 2,
    files: workspace,
    modelValue: 1,
    readOnly: false,
    wrap: false,
  },
  render: (args) => ({
    components: { UiSourceEditor, UiButton },
    setup() {
      const documents = ref<readonly UiSourceEditorFile[]>(
        args.files.length ? [...args.files] : [...workspace],
      )
      const openIds = ref(args.files.map((file) => file.id))
      const selection = ref(args.modelValue)
      const editor = useTemplateRef<InstanceType<typeof UiSourceEditor>>('editor')
      const actions = useTemplateRef<HTMLElement>('actions')

      const files = computed(() =>
        openIds.value.flatMap((id) => documents.value.filter((file) => file.id === id)),
      )

      function selectFile(id: number): void {
        selection.value = id
      }

      function updateContent(id: number, content: string): void {
        documents.value = documents.value.map((file) =>
          file.id === id ? { ...file, content } : file,
        )
      }

      function closeFile(id: number): void {
        const index = openIds.value.indexOf(id)

        if (index === -1) {
          return
        }

        openIds.value = openIds.value.filter((item) => item !== id)

        if (selection.value === id) {
          selection.value = openIds.value[index] ?? openIds.value[index - 1] ?? null
        }

        void nextTick(() => {
          if (selection.value !== null) {
            editor.value?.focusFile(selection.value)
          } else {
            actions.value?.querySelector('button')?.focus()
          }
        })
      }

      function openExample(): void {
        openIds.value = documents.value.map((file) => file.id)
        selection.value = openIds.value[0] ?? null
      }

      async function navigateToSource(): Promise<void> {
        if (!openIds.value.includes(2)) {
          openIds.value = [...openIds.value, 2]
        }

        selection.value = 2
        await nextTick()

        const file = documents.value.find((item) => item.id === 2)
        const start = file?.content.indexOf('class="card"') ?? -1

        if (start >= 0) {
          editor.value?.selectRange(2, start, start + 'class="card"'.length)
        }
      }

      return {
        args,
        files,
        selection,
        selectFile,
        updateContent,
        closeFile,
        openExample,
        navigateToSource,
      }
    },
    template: `
      <div class="source-editor-story">
        <ui-source-editor
          ref="editor"
          :files="files"
          :model-value="selection"
          :heading="args.heading"
          :level="args.level"
          :read-only="args.readOnly ?? false"
          :wrap="args.wrap ?? false"
          @update:model-value="selectFile"
          @update:content="updateContent"
          @close="closeFile"
        >
          <template #actions>
            <div ref="actions" class="source-editor-story__actions">
              <ui-button size="sm" variant="ghost" @click="openExample">
                Open files
              </ui-button>
              <ui-button size="sm" variant="ghost" @click="navigateToSource">
                Go to source
              </ui-button>
            </div>
          </template>

          <template #empty-actions>
            <ui-button size="sm" variant="outline" @click="openExample">
              Load example
            </ui-button>
          </template>
        </ui-source-editor>
      </div>
    `,
  }),
} satisfies Meta<UiSourceEditorProps>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Empty: Story = {
  args: {
    files: [],
    modelValue: null,
  },
}

export const ReadOnly: Story = {
  args: {
    readOnly: true,
  },
}

export const SourceNavigation: Story = {
  tags: ['!autodocs'],
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Go to source' }))

    await expect(canvas.getByRole('tab', { name: 'Card.vue' })).toHaveAttribute(
      'aria-selected',
      'true',
    )

    await expect(canvas.getByRole('textbox', { name: 'Card.vue' })).toHaveFocus()
  },
}

export const ReopenFile: Story = {
  tags: ['!autodocs'],
  play: async ({ canvas, userEvent }) => {
    const tab = canvas.getByRole('tab', { name: 'App.vue' })

    tab.focus()
    await userEvent.keyboard('{Delete}')

    await expect(canvas.queryByRole('tab', { name: 'App.vue' })).toBeNull()

    await userEvent.click(canvas.getByRole('button', { name: 'Open files' }))

    await expect(canvas.getByRole('textbox', { name: 'App.vue' })).toHaveTextContent('import Card')
  },
}
