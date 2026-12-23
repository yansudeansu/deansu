import { UiCodeBlock, UiText, type UiCodeBlockProps, type UiCodeToken } from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'

interface CodeBlockStoryArgs extends UiCodeBlockProps {
  readonly footerContent?: string
}

const plainSource = `.button {
  padding: 8px 16px;
  color: var(--deansu-color-primary);
}`

const cssTokens: readonly UiCodeToken[] = [
  { text: '/* Shared button styles */\n', kind: 'comment' },
  { text: '.button', kind: 'selector' },
  { text: ' {\n', kind: 'punctuation' },
  { text: '  padding', kind: 'property' },
  { text: ': ', kind: 'punctuation' },
  { text: '8px 16px', kind: 'number' },
  { text: ';\n', kind: 'punctuation' },
  { text: '  color', kind: 'property' },
  { text: ': ', kind: 'punctuation' },
  { text: 'var', kind: 'function' },
  { text: '(', kind: 'punctuation' },
  { text: '--deansu-color-primary', kind: 'variable' },
  { text: ');\n}', kind: 'punctuation' },
]

const htmlTokens: readonly UiCodeToken[] = [
  { text: '<', kind: 'punctuation' },
  { text: 'button', kind: 'keyword' },
  { text: ' class', kind: 'property' },
  { text: '=', kind: 'operator' },
  { text: '"button"', kind: 'string' },
  { text: '>', kind: 'punctuation' },
  { text: 'Save' },
  { text: '</', kind: 'punctuation' },
  { text: 'button', kind: 'keyword' },
  { text: '>', kind: 'punctuation' },
]

const meta = {
  title: 'Molecules/Code Block',
  component: UiCodeBlock,
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Displays plain or pre-tokenized source code with an optional filename and footer. Syntax highlighting is supplied by the consumer and follows the active theme.',
      },
    },
  },
  args: {
    source: plainSource,
    embedded: false,
    footerContent: '',
  },
  argTypes: {
    source: {
      control: 'text',
      description: 'Plain source text or an array of syntax tokens.',
    },
    filename: {
      control: 'text',
      description: 'Optional filename displayed above the source.',
    },
    embedded: {
      control: 'boolean',
      description: 'Remove the outer border and use more compact spacing.',
    },
    footerContent: {
      control: 'text',
      description: 'Example content supplied through the footer slot.',
      table: {
        category: 'Story',
      },
    },
  },
  render: (args) => ({
    components: { UiCodeBlock, UiText },
    setup: () => ({ args }),
    template: `
      <ui-code-block
        :source="args.source"
        :filename="args.filename"
        :embedded="args.embedded"
      >
        <template v-if="args.footerContent" #footer>
          <ui-text variant="label" tone="secondary">
            {{ args.footerContent }}
          </ui-text>
        </template>
      </ui-code-block>
    `,
  }),
} satisfies Meta<CodeBlockStoryArgs>

export default meta

type Story = StoryObj<typeof meta>

export const Plain: Story = {}

export const WithFilename: Story = {
  args: {
    filename: 'button.css',
  },
}

export const HighlightedCSS: Story = {
  args: {
    source: cssTokens,
    filename: 'button.css',
  },
  argTypes: {
    source: {
      control: 'object',
    },
  },
}

export const HighlightedHTML: Story = {
  args: {
    source: htmlTokens,
    filename: 'index.html',
  },
  argTypes: {
    source: {
      control: 'object',
    },
  },
}

export const WithFooter: Story = {
  args: {
    source: cssTokens,
    filename: 'button.css',
    footerContent: 'The primary color resolves from the active theme.',
  },
  argTypes: {
    source: {
      control: 'object',
    },
  },
}

export const Embedded: Story = {
  args: {
    source: htmlTokens,
    filename: 'index.html',
    embedded: true,
  },
  argTypes: {
    source: {
      control: 'object',
    },
  },
}
