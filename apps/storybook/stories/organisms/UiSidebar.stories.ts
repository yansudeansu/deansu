import { UiLink, UiSidebar, type UiSidebarGroup, type UiSidebarProps } from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { useArgs } from 'storybook/preview-api'

interface SidebarStoryArgs extends UiSidebarProps {
  readonly customLinks?: boolean
}

const groups: readonly UiSidebarGroup[] = [
  {
    label: 'Getting started',
    links: [
      { href: '#introduction', label: 'Introduction' },
      { href: '#installation', label: 'Installation' },
    ],
  },
  {
    label: 'CLI',
    links: [
      { href: '#analyzing-a-project', label: 'Analyzing a project' },
      { href: '#commands', label: 'Command reference' },
      { href: '#results', label: 'Reading results' },
    ],
  },
  {
    label: 'Guides',
    links: [
      { href: '#class-usages', label: 'Class usages' },
      { href: '#custom-properties', label: 'Custom properties' },
      { href: '#style-conflicts', label: 'Style conflicts' },
    ],
  },
]

const meta = {
  title: 'Organisms/Sidebar',
  component: UiSidebar,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'Grouped secondary navigation with current-page highlighting and an optional custom link slot for application-specific routing.',
      },
    },
  },
  args: {
    groups,
    navigationLabel: 'Documentation navigation',
    currentHref: '#class-usages',
    customLinks: false,
  },
  argTypes: {
    groups: {
      control: 'object',
    },
    navigationLabel: {
      control: 'text',
    },
    currentHref: {
      control: 'text',
      description: 'Destination of the current page.',
    },
    customLinks: {
      control: 'boolean',
      description: 'Use a custom link slot to demonstrate interactive navigation state.',
      table: {
        category: 'Story',
      },
    },
  },
  render: (args) => {
    const [, updateArgs] = useArgs<SidebarStoryArgs>()

    function selectLink(href: string): void {
      updateArgs({ currentHref: href })
    }

    return {
      components: { UiLink, UiSidebar },
      setup: () => ({ args, selectLink }),
      template: `
        <ui-sidebar
          :groups="args.groups"
          :navigation-label="args.navigationLabel"
          :current-href="args.currentHref"
        >
          <template v-if="args.customLinks" #link="{ link, current }">
            <ui-link
              :href="link.href"
              :aria-current="current ? 'page' : undefined"
              @click.prevent="selectLink(link.href)"
            >
              {{ link.label }}
            </ui-link>
          </template>
        </ui-sidebar>
      `,
    }
  },
} satisfies Meta<SidebarStoryArgs>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const NoCurrentPage: Story = {
  args: {
    currentHref: '',
  },
}

export const SingleGroup: Story = {
  args: {
    groups: [
      {
        label: 'Guides',
        links: [
          { href: '#class-usages', label: 'Class usages' },
          { href: '#custom-properties', label: 'Custom properties' },
          { href: '#style-conflicts', label: 'Style conflicts' },
        ],
      },
    ],
  },
}

export const CustomNavigation: Story = {
  args: {
    customLinks: true,
  },
}

const packageGroups: readonly UiSidebarGroup[] = [
  ...groups.map((group) => ({
    ...group,
    collapsible: true,
  })),
  {
    label: '@deansu/node',
    collapsible: true,
    links: [{ href: '#node', label: 'Overview' }],
  },
  {
    label: '@deansu/contracts',
    collapsible: true,
    links: [{ href: '#contracts', label: 'Overview' }],
  },
]

export const CollapsibleGroups: Story = {
  args: {
    groups: packageGroups,
    customLinks: true,
  },
}

export const CollapsedGroups: Story = {
  args: {
    groups: packageGroups,
    currentHref: '',
    customLinks: true,
  },
}

export const ActiveDirectLink: Story = {
  args: {
    groups: packageGroups,
    currentHref: '#node',
    customLinks: true,
  },
}
