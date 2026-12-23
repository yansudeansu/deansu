import {
  UiCodeBlock,
  UiHeading,
  UiLink,
  UiPageLayout,
  UiSidebar,
  UiSidebarLayout,
  UiText,
  type UiSidebarGroup,
} from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { useArgs } from 'storybook/preview-api'
import { computed, useId } from 'vue'

interface SidebarLayoutStoryArgs {
  readonly currentHref: string
  readonly showExamples: boolean
}

const articles = [
  {
    href: '#class-usages',
    label: 'Class usages',
    title: 'Finding class usages',
    description:
      'CSS classes are often defined in one file and referenced throughout a project. Deansu helps you discover those relationships.',
    examples: [
      {
        title: 'Class definition',
        filename: 'button.css',
        source: '.button {\n  padding: 8px 16px;\n}',
      },
      {
        title: 'Class reference',
        filename: 'index.html',
        source: '<button class="button">Save</button>',
      },
      {
        title: 'Another reference',
        filename: 'settings.html',
        source: '<button class="button">Update settings</button>',
      },
      {
        title: 'Analyze the project',
        filename: 'Shell',
        source: 'deansu analyze .',
      },
    ],
  },
  {
    href: '#custom-properties',
    label: 'Custom properties',
    title: 'Tracing custom properties',
    description:
      'Custom properties can be defined in one stylesheet and referenced throughout a project.',
    examples: [
      {
        title: 'Property definition',
        filename: 'tokens.css',
        source: ':root {\n  --color-primary: #195fa3;\n}',
      },
      {
        title: 'Property reference',
        filename: 'button.css',
        source: '.button {\n  color: var(--color-primary);\n}',
      },
    ],
  },
  {
    href: '#style-conflicts',
    label: 'Style conflicts',
    title: 'Investigating style conflicts',
    description: 'Examine potentially conflicting style declarations and their source evidence.',
    examples: [
      {
        title: 'Base declaration',
        filename: 'button.css',
        source: '.button {\n  color: #64748b;\n}',
      },
      {
        title: 'More specific declaration',
        filename: 'theme.css',
        source: '.button.primary {\n  color: #195fa3;\n}',
      },
    ],
  },
] as const

const groups: readonly UiSidebarGroup[] = [
  {
    label: 'Guides',
    links: articles.map(({ href, label }) => ({ href, label })),
  },
]

const meta = {
  title: 'Templates/Sidebar Layout',
  component: UiSidebarLayout,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'A responsive two-column template with a sticky sidebar and flexible content region. The sidebar moves above the content on smaller screens.',
      },
    },
  },
  args: {
    currentHref: '#class-usages',
    showExamples: true,
  },
  argTypes: {
    currentHref: {
      control: 'select',
      options: articles.map((article) => article.href),
      description: 'Selected documentation article in the example.',
      table: {
        category: 'Story',
      },
    },
    showExamples: {
      control: 'boolean',
      description: 'Include code examples to demonstrate longer page content.',
      table: {
        category: 'Story',
      },
    },
  },
  render: (args) => {
    const [, updateArgs] = useArgs<SidebarLayoutStoryArgs>()

    function selectArticle(href: string): void {
      updateArgs({ currentHref: href })
    }

    return {
      components: {
        UiCodeBlock,
        UiHeading,
        UiLink,
        UiPageLayout,
        UiSidebar,
        UiSidebarLayout,
        UiText,
      },
      setup() {
        const mainId = useId()
        const article = computed(
          () => articles.find((entry) => entry.href === args.currentHref) ?? articles[0],
        )

        return { args, groups, mainId, article, selectArticle }
      },
      template: `
        <ui-page-layout :main-id="mainId">
          <ui-sidebar-layout>
            <template #sidebar>
              <ui-sidebar
                :groups="groups"
                :current-href="args.currentHref"
                navigation-label="Documentation navigation"
              >
                <template #link="{ link, current }">
                  <ui-link
                    :href="link.href"
                    :aria-current="current ? 'page' : undefined"
                    @click.prevent="selectArticle(link.href)"
                  >
                    {{ link.label }}
                  </ui-link>
                </template>
              </ui-sidebar>
            </template>

            <article>
              <ui-heading :level="1">{{ article.title }}</ui-heading>
              <ui-text>{{ article.description }}</ui-text>

              <template v-if="args.showExamples">
                <section v-for="example in article.examples" :key="example.title">
                  <ui-heading :level="2">{{ example.title }}</ui-heading>
                  <ui-code-block
                    :source="example.source"
                    :filename="example.filename"
                  />
                </section>
              </template>
            </article>
          </ui-sidebar-layout>
        </ui-page-layout>
      `,
    }
  },
} satisfies Meta<SidebarLayoutStoryArgs>

export default meta

type Story = StoryObj<typeof meta>

export const Documentation: Story = {}

export const ShortContent: Story = {
  args: {
    showExamples: false,
  },
}
