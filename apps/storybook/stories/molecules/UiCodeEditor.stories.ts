import { UiButton } from '@deansu/ui'
import { UiCodeEditor, type UiCodeEditorProps } from '@deansu/ui/editor'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { useArgs } from 'storybook/preview-api'
import { expect, fn, waitFor } from 'storybook/test'
import { useTemplateRef } from 'vue'
import './UiCodeEditor.stories.css'

interface CodeEditorStoryArgs extends UiCodeEditorProps {
  readonly 'onUpdate:modelValue'?: (value: string) => void
}

const cssSource = `/* Shared component styles */
:root {
  --color-primary: #195fa3;
}

.button {
  padding: 8px 16px;
  border-radius: 8px;
  background-color: var(--color-primary);
  color: white;
}

.button:hover {
  background-color: #124778;
}`

const htmlSource = `<article class="card">
  <h2 class="card-title">Project settings</h2>

  <p>Manage your project preferences.</p>

  <button class="button">
    Save changes
  </button>
</article>`

const meta = {
  title: 'Molecules/Code Editor',
  component: UiCodeEditor,
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'An accessible source editor with language-aware highlighting, line numbers and editing history. Uses the Deansu design system syntax colors.',
      },
    },
  },
  args: {
    modelValue: cssSource,
    label: 'CSS source',
    language: 'css',
    readOnly: false,
    wrap: false,
    fill: false,
    'onUpdate:modelValue': fn(),
  },
  argTypes: {
    modelValue: {
      control: 'text',
      description: 'Current source document.',
    },
    label: {
      control: 'text',
      description: 'Accessible name of the editor.',
    },
    language: {
      control: 'inline-radio',
      options: ['text', 'html', 'css', 'javascript', 'jsx', 'typescript', 'tsx', 'vue', 'svelte'],
    },
    readOnly: {
      control: 'boolean',
    },
    wrap: {
      control: 'boolean',
      description: 'Wrap long lines instead of scrolling horizontally.',
    },
    fill: {
      control: 'boolean',
      description: 'Fill a container with a defined height and scroll internally.',
    },
    'onUpdate:modelValue': {
      control: false,
    },
  },
  render: (args) => {
    const [, updateArgs] = useArgs<CodeEditorStoryArgs>()

    function updateValue(value: string): void {
      updateArgs({ modelValue: value })
      args['onUpdate:modelValue']?.(value)
    }

    return {
      components: { UiCodeEditor },
      setup: () => ({ args, updateValue }),
      template: `
        <ui-code-editor
          :model-value="args.modelValue"
          :label="args.label"
          :language="args.language"
          :read-only="args.readOnly"
          :wrap="args.wrap"
          :fill="args.fill"
          @update:model-value="updateValue"
        />
      `,
    }
  },
} satisfies Meta<CodeEditorStoryArgs>

export default meta

type Story = StoryObj<typeof meta>

export const CSS: Story = {}

export const HTML: Story = {
  args: {
    modelValue: htmlSource,
    label: 'HTML source',
    language: 'html',
  },
}

export const PlainText: Story = {
  args: {
    modelValue: 'Understand how styles connect across your project.',
    label: 'Plain text source',
    language: 'text',
  },
}

export const ReadOnly: Story = {
  args: {
    readOnly: true,
  },
  play: async ({ canvas }) => {
    const editor = canvas.getByRole('textbox', { name: 'CSS source' })

    await expect(editor).toHaveAttribute('aria-readonly', 'true')
    await expect(editor).toHaveAttribute('contenteditable', 'false')
  },
}

export const Wrapped: Story = {
  args: {
    modelValue:
      '.card { display: grid; grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr)); gap: var(--deansu-space-16); }',
    wrap: true,
  },
}

export const Fill: Story = {
  args: {
    fill: true,
    modelValue: Array.from(
      { length: 40 },
      (_, index) => '.item-' + (index + 1) + ' { padding: 8px; }',
    ).join('\n'),
  },
  parameters: {
    docs: {
      description: {
        story: 'The editor fills a constrained container. Long documents scroll inside the editor.',
      },
    },
  },
  decorators: [
    () => ({
      template: '<div class="code-editor-story__container"><story /></div>',
    }),
  ],
  play: async ({ canvas }) => {
    const textbox = canvas.getByRole('textbox', { name: 'CSS source' })
    const container = textbox.closest<HTMLElement>('.code-editor-story__container')
    const editor = textbox.closest<HTMLElement>('.cm-editor')
    const scroller = textbox.closest<HTMLElement>('.cm-scroller')

    if (!container || !editor || !scroller) {
      throw new Error('Missing constrained editor markup.')
    }

    await waitFor(async () => {
      await expect(container.clientHeight).toBeGreaterThan(0)
      await expect(
        Math.abs(editor.getBoundingClientRect().height - container.getBoundingClientRect().height),
      ).toBeLessThan(1)
      await expect(scroller.scrollHeight).toBeGreaterThan(scroller.clientHeight)
      await expect(container.scrollHeight).toBeLessThanOrEqual(container.clientHeight + 1)
    })

    const initialScrollTop = scroller.scrollTop

    scroller.scrollTop = 100

    await waitFor(async () => {
      await expect(scroller.scrollTop).toBeGreaterThan(0)
    })

    scroller.scrollTop = initialScrollTop
  },
}

export const Editing: Story = {
  args: {
    modelValue: '',
    label: 'Editable source',
    language: 'text',
  },
  play: async ({ args, canvas, userEvent }) => {
    const editor = canvas.getByRole('textbox', { name: 'Editable source' })

    await userEvent.click(editor)
    await userEvent.keyboard('body')

    await expect(editor).toHaveTextContent('body')
    await expect(args['onUpdate:modelValue']).toHaveBeenLastCalledWith('body')
  },
}

export const SourceNavigation: Story = {
  render: (args) => {
    const [, updateArgs] = useArgs<CodeEditorStoryArgs>()

    return {
      components: { UiCodeEditor, UiButton },
      setup() {
        const editor = useTemplateRef<InstanceType<typeof UiCodeEditor>>('editor')

        function selectDeclaration(): void {
          const declaration = 'color: white;'
          const start = args.modelValue.indexOf(declaration)

          if (start >= 0) {
            editor.value?.selectRange(start, start + declaration.length)
          }
        }

        function updateValue(value: string): void {
          updateArgs({ modelValue: value })
        }

        return { args, selectDeclaration, updateValue }
      },
      template: `
        <div>
          <ui-button @click="selectDeclaration">Select declaration</ui-button>

          <ui-code-editor
            ref="editor"
            v-bind="args"
            @update:model-value="updateValue"
          />
        </div>
      `,
    }
  },
  play: async ({ args, canvas, userEvent }) => {
    const editor = canvas.getByRole('textbox', { name: 'CSS source' })

    await userEvent.click(canvas.getByRole('button', { name: 'Select declaration' }))

    await expect(editor).toHaveFocus()

    await waitFor(async () => {
      await expect(editor.ownerDocument.getSelection()?.toString()).toBe('color: white;')
    })

    await expect(args['onUpdate:modelValue']).not.toHaveBeenCalled()
  },
}

export const KeyboardNavigation: Story = {
  render: (args) => ({
    components: { UiCodeEditor, UiButton },
    setup: () => ({ args }),
    template: `
      <div>
        <ui-code-editor
          :model-value="args.modelValue"
          :label="args.label"
          :language="args.language"
        />

        <ui-button>Next control</ui-button>
      </div>
    `,
  }),
  play: async ({ canvas, userEvent }) => {
    const editor = canvas.getByRole('textbox', { name: 'CSS source' })

    await userEvent.click(editor)
    await expect(editor).toHaveFocus()

    await userEvent.tab()

    await expect(canvas.getByRole('button', { name: 'Next control' })).toHaveFocus()
  },
}

export const JavaScript: Story = {
  args: {
    label: 'JavaScript source',
    language: 'javascript',
    modelValue: `export function createCard(title) {
  const card = document.createElement('article')
  card.className = 'card'
  card.textContent = title
  return card
}`,
  },
}

export const JSX: Story = {
  args: {
    label: 'JSX source',
    language: 'jsx',
    modelValue: `import './card.css'

export function Card({ title }) {
  return (
    <article className="card">
      <h2 className="card-title">{title}</h2>
    </article>
  )
}`,
  },
}

export const TSX: Story = {
  args: {
    label: 'TSX source',
    language: 'tsx',
    modelValue: `import './card.css'

interface CardProps {
  title: string
}

export function Card({ title }: CardProps) {
  return (
    <article className="card">
      <h2 className="card-title">{title}</h2>
    </article>
  )
}`,
  },
}

export const Vue: Story = {
  args: {
    label: 'Vue source',
    language: 'vue',
    modelValue: `<script setup lang="ts">
defineProps<{ title: string }>()
</script>

<template>
  <article class="card">
    <h2 class="card-title">{{ title }}</h2>
  </article>
</template>

<style scoped>
.card {
  padding: 1rem;
}
</style>`,
  },
}

export const Angular: Story = {
  args: {
    label: 'Angular source',
    language: 'typescript',
    modelValue: `import { Component, input } from '@angular/core'

@Component({
  selector: 'app-card',
  templateUrl: './card.html',
  styleUrl: './card.css',
})
export class Card {
  readonly title = input.required<string>()
}`,
  },
}

export const Svelte: Story = {
  args: {
    label: 'Svelte source',
    language: 'svelte',
    modelValue: `<script lang="ts">
  let { title }: { title: string } = $props()
</script>

<article class="card">
  <h2 class="card-title">{title}</h2>
</article>

<style>
  .card {
    padding: 1rem;
  }
</style>`,
  },
}
