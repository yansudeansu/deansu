import { UiHeadingAnchor, UiLink, UiText, type UiHeadingAnchorProps } from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'

interface HeadingAnchorStoryArgs extends UiHeadingAnchorProps {
  readonly content: string
}

const meta = {
  title: 'Molecules/HeadingAnchor',
  component: UiHeadingAnchor,
  parameters: {
    docs: {
      description: {
        component:
          'A semantic heading whose text and icon form a single accessible permalink. Uses native anchor navigation and supports consumer-managed routing through its click event.',
      },
    },
  },
  args: {
    content: 'Source mapping',
    level: 2,
    variant: 'default',
    id: 'source-mapping',
    href: '#source-mapping',
    label: 'Link to Source mapping',
  },
  argTypes: {
    content: { control: 'text' },
    level: {
      control: 'inline-radio',
      options: [1, 2, 3, 4, 5, 6],
    },
    variant: {
      control: 'inline-radio',
      options: ['default', 'display'],
    },
    id: { control: 'text' },
    href: { control: 'text' },
    label: { control: 'text' },
  },
  render: (args) => ({
    components: { UiHeadingAnchor },
    setup: () => ({ args }),
    template: `
      <ui-heading-anchor
        :level="args.level"
        :variant="args.variant"
        :id="args.id"
        :href="args.href"
        :label="args.label"
      >
        {{ args.content }}
      </ui-heading-anchor>
    `,
  }),
} satisfies Meta<HeadingAnchorStoryArgs>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Subsection: Story = {
  args: {
    level: 3,
    content: 'Mapping class references',
    id: 'mapping-class-references',
    href: '#mapping-class-references',
    label: 'Link to Mapping class references',
  },
}

export const LongHeading: Story = {
  args: {
    content: 'Resolving external stylesheet resources across multiple component styling contexts',
    id: 'external-stylesheet-resources',
    href: '#external-stylesheet-resources',
    label: 'Link to external stylesheet resources',
  },
  parameters: {
    viewport: {
      defaultViewport: 'mobile1',
    },
  },
}

export const FormattedContent: Story = {
  render: (args) => ({
    components: { UiHeadingAnchor, UiText },
    setup: () => ({ args }),
    template: `
      <ui-heading-anchor
        :level="args.level"
        :id="args.id"
        :href="args.href"
        :label="args.label"
      >
        <ui-text as="code" variant="code">{{ args.content }}</ui-text>
      </ui-heading-anchor>
    `,
  }),
  args: {
    content: 'createProjectAnalyzer',
    id: 'createprojectanalyzer',
    href: '#createprojectanalyzer',
    label: 'Link to createProjectAnalyzer',
  },
}

export const AccessiblePermalink: Story = {
  play: async ({ canvas }) => {
    const heading = canvas.getByRole('heading', { level: 2 })
    const link = canvas.getByRole('link', { name: /^Source mapping$/ })

    await expect(heading).toHaveAttribute('id', 'source-mapping')
    await expect(link).toHaveAttribute('href', '#source-mapping')
    await expect(link).toBeVisible()

    link.focus()

    await expect(link).toHaveFocus()
  },
}

export const IconOnly: Story = {
  args: {
    iconOnly: true,
    content: 'API reference',
    id: 'api-reference',
    href: '#api-reference',
    label: 'Link to API reference',
  },
  render: (args) => ({
    components: { UiHeadingAnchor, UiLink },
    setup: () => ({ args }),
    template: `
      <ui-heading-anchor
        :level="args.level"
        :id="args.id"
        :href="args.href"
        :label="args.label"
        :icon-only="args.iconOnly"
      >
        <ui-link href="/docs/packages/core">{{ args.content }}</ui-link>
      </ui-heading-anchor>
    `,
  }),
  play: async ({ canvas }) => {
    const heading = canvas.getByRole('heading', { level: 2 })
    const authoredLink = canvas.getByRole('link', { name: /^API reference$/ })
    const permalink = canvas.getByRole('link', { name: 'Link to API reference' })

    await expect(authoredLink).toHaveAttribute('href', '/docs/packages/core')
    await expect(permalink).toHaveAttribute('href', '#api-reference')
    await expect(heading.querySelectorAll('a')).toHaveLength(2)
    await expect(heading.querySelector('a a')).toBeNull()
  },
}
