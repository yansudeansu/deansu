import { UiButton, UiIcon, UiTooltip, type UiTooltipProps } from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'

interface TooltipStoryArgs extends UiTooltipProps {
  readonly label: string
  readonly iconOnly?: boolean
}

const meta = {
  title: 'Atoms/Tooltip',
  component: UiTooltip,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'Contextual information displayed on pointer hover or keyboard focus. Press Escape to dismiss the tooltip without moving focus.',
      },
    },
  },
  args: {
    text: 'Discover relationships between CSS declarations.',
    label: 'Analyze styles',
    placement: 'top',
    alignment: 'center',
    openDelay: 400,
    disabled: false,
    decorative: false,
    iconOnly: false,
  },
  argTypes: {
    text: {
      control: 'text',
      description: 'Content displayed inside the tooltip.',
    },
    label: {
      control: 'text',
      description: 'Visible content or accessible name of the trigger.',
      table: {
        category: 'Story',
      },
    },
    iconOnly: {
      control: 'boolean',
      description: 'Render the example trigger as an icon-only button.',
      table: {
        category: 'Story',
      },
    },
    placement: {
      control: 'inline-radio',
      options: ['top', 'bottom', 'left', 'right'],
    },
    alignment: {
      control: 'inline-radio',
      options: ['start', 'center', 'end'],
    },
    openDelay: {
      control: {
        type: 'number',
        min: 0,
        max: 2000,
        step: 100,
      },
      description:
        'Opening delay in milliseconds for pointer hover. Keyboard focus opens immediately.',
    },
    disabled: {
      control: 'boolean',
      description: 'Disable the tooltip without disabling its trigger.',
    },
    decorative: {
      control: 'boolean',
      description: 'Hide the tooltip from assistive technology when its content is redundant.',
    },
  },
  render: (args) => ({
    components: { UiButton, UiIcon, UiTooltip },
    setup: () => ({ args }),
    template: `
      <ui-tooltip
        v-slot="{ descriptionId }"
        :text="args.text"
        :placement="args.placement"
        :alignment="args.alignment"
        :open-delay="args.openDelay"
        :disabled="args.disabled"
        :decorative="args.decorative"
      >
        <ui-button
          variant="outline"
          :icon-only="args.iconOnly"
          :aria-label="args.iconOnly ? args.label : undefined"
          :aria-describedby="descriptionId"
        >
          <ui-icon v-if="args.iconOnly" name="search" />
          <template v-else>{{ args.label }}</template>
        </ui-button>
      </ui-tooltip>
    `,
  }),
} satisfies Meta<TooltipStoryArgs>

export default meta

type Story = StoryObj<typeof meta>

export const Top: Story = {}

export const Bottom: Story = {
  args: {
    placement: 'bottom',
  },
}

export const Instant: Story = {
  args: {
    openDelay: 0,
  },
}

export const Delayed: Story = {
  args: {
    openDelay: 1000,
  },
}

export const LongContent: Story = {
  args: {
    text: 'Analyze your project to discover class references, custom property dependencies and potentially conflicting style declarations.',
  },
}

export const Decorative: Story = {
  args: {
    text: 'Search documentation',
    label: 'Search documentation',
    decorative: true,
    iconOnly: true,
  },
  parameters: {
    docs: {
      description: {
        story:
          'The tooltip repeats the accessible name of the icon-only button, so it is hidden from assistive technology to avoid duplicate announcements.',
      },
    },
  },
}

export const Disabled: Story = {
  args: {
    disabled: true,
  },
}

export const HoverAndFocus: Story = {
  tags: ['!autodocs'],
  args: {
    openDelay: 0,
  },
  play: async ({ canvas, userEvent, args }) => {
    const trigger = canvas.getByRole('button', { name: args.label })

    await expect(canvas.queryByRole('tooltip')).not.toBeInTheDocument()

    await userEvent.hover(trigger)

    const tooltip = await canvas.findByRole('tooltip')

    await expect(tooltip).toBeVisible()
    await expect(tooltip).toHaveTextContent(args.text)
    await expect(trigger).toHaveAccessibleDescription(args.text)

    await userEvent.unhover(trigger)

    await expect(tooltip).not.toBeVisible()

    await userEvent.tab()

    await expect(trigger).toHaveFocus()
    await expect(tooltip).toBeVisible()

    await userEvent.keyboard('{Escape}')

    await expect(tooltip).not.toBeVisible()
    await expect(trigger).toHaveFocus()
  },
}

export const PointerActivation: Story = {
  tags: ['!autodocs'],
  args: {
    openDelay: 0,
  },
  play: async ({ canvas, userEvent, args }) => {
    const trigger = canvas.getByRole('button', { name: args.label })

    await userEvent.hover(trigger)

    const tooltip = await canvas.findByRole('tooltip')

    await expect(tooltip).toBeVisible()

    await userEvent.click(trigger)

    await expect(tooltip).not.toBeVisible()
    await expect(trigger).toHaveFocus()

    await userEvent.unhover(trigger)
    await expect(tooltip).not.toBeVisible()

    await userEvent.hover(trigger)
    await expect(tooltip).toBeVisible()
  },
}

export const Left: Story = {
  args: { placement: 'left' },
}

export const Right: Story = {
  args: { placement: 'right' },
}

export const StartAligned: Story = {
  args: { placement: 'bottom', alignment: 'start' },
}

export const EndAligned: Story = {
  args: { placement: 'bottom', alignment: 'end' },
}
