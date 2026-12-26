import {
  UiHeader,
  UiLink,
  UiLogo,
  UiSearch,
  UiText,
  type UiHeaderLink,
  type UiHeaderProps,
  type UiSearchResult,
} from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { useArgs } from 'storybook/preview-api'
import { fn } from 'storybook/test'
import { computed, ref } from 'vue'
import { documentationResults, filterSearchResults } from './search-fixtures.js'

interface HeaderStoryArgs extends UiHeaderProps {
  readonly showLogo?: boolean
  readonly showSearch?: boolean
  readonly showActions?: boolean
  readonly customLinks?: boolean
  readonly currentHref?: string
  readonly version?: string
  readonly onSearchSelect?: (result: UiSearchResult) => void
}

const navigationLinks: readonly UiHeaderLink[] = [
  { href: '#documentation', label: 'Documentation' },
  { href: '#playground', label: 'Playground' },
  { href: '#changelog', label: 'Changelog' },
]

const meta = {
  title: 'Organisms/Header',
  component: UiHeader,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'A responsive site header with primary navigation and optional logo, search, custom link and actions slots.',
      },
    },
  },
  args: {
    links: navigationLinks,
    navigationLabel: 'Primary navigation',
    showLogo: true,
    showSearch: false,
    showActions: false,
    customLinks: false,
    currentHref: '#documentation',
    version: 'v0.1.0',
    onSearchSelect: fn(),
  },
  argTypes: {
    links: {
      control: 'object',
    },
    navigationLabel: {
      control: 'text',
    },
    showLogo: {
      control: 'boolean',
      table: {
        category: 'Story',
      },
    },
    showSearch: {
      control: 'boolean',
      table: {
        category: 'Story',
      },
    },
    showActions: {
      control: 'boolean',
      table: {
        category: 'Story',
      },
    },
    customLinks: {
      control: 'boolean',
      description: 'Use the link slot to provide an interactive current-page state.',
      table: {
        category: 'Story',
      },
    },
    currentHref: {
      control: 'text',
      description: 'Current navigation destination in the example.',
      table: {
        category: 'Story',
      },
    },
    version: {
      control: 'text',
      description: 'Example version displayed in the actions slot.',
      table: {
        category: 'Story',
      },
    },
    onSearchSelect: {
      control: false,
      table: {
        category: 'Story',
      },
    },
  },
  render: (args) => {
    const [, updateArgs] = useArgs<HeaderStoryArgs>()

    function selectLink(href: string): void {
      updateArgs({ currentHref: href })
    }

    return {
      components: { UiHeader, UiLink, UiLogo, UiSearch, UiText },
      setup() {
        const query = ref('')
        const results = computed(() => filterSearchResults(documentationResults, query.value))

        return { args, query, results, selectLink }
      },
      template: `
        <ui-header :links="args.links" :navigation-label="args.navigationLabel">
          <template v-if="args.showLogo" #logo>
            <ui-link
              href="https://deansu.jp"
              target="_blank"
              rel="noopener noreferrer"
            >
              <ui-logo name="Deansu" />
            </ui-link>
          </template>

          <template v-if="args.showSearch" #search>
            <ui-search
              v-model="query"
              :results="results"
              label="Search documentation"
              placeholder="Search docs..."
              @select="args.onSearchSelect"
            />
          </template>

          <template v-if="args.customLinks" #link="{ link }">
            <ui-link
              :href="link.href"
              :aria-current="link.href === args.currentHref ? 'page' : undefined"
              @click.prevent="selectLink(link.href)"
            >
              {{ link.label }}
            </ui-link>
          </template>

          <template v-if="args.showActions" #actions>
            <ui-text as="span" variant="code" tone="muted">
              {{ args.version }}
            </ui-text>
          </template>
        </ui-header>
      `,
    }
  },
} satisfies Meta<HeaderStoryArgs>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const WithSearch: Story = {
  args: {
    showSearch: true,
  },
}

export const CurrentPage: Story = {
  args: {
    customLinks: true,
  },
}

export const Complete: Story = {
  args: {
    showSearch: true,
    showActions: true,
    customLinks: true,
  },
}
