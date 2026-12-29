import { UiCodeBlock, UiDiagram } from '@deansu/ui'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'

const source = `flowchart LR
  A[Source] --> B[Analysis]
  B --> C[Findings]`

function diagramImage(width: number): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="120" viewBox="0 0 480 120">
    <g fill="#e2e8f0" stroke="#64748b">
      <rect x="10" y="35" width="130" height="50" rx="8"/>
      <rect x="175" y="35" width="130" height="50" rx="8"/>
      <rect x="340" y="35" width="130" height="50" rx="8"/>
    </g>
    <g fill="none" stroke="#64748b" stroke-width="2">
      <path d="M140 60H175 M168 54L175 60L168 66"/>
      <path d="M305 60H340 M333 54L340 60L333 66"/>
    </g>
    <g fill="#1e293b" font-family="sans-serif" font-size="14" text-anchor="middle">
      <text x="75" y="65">Source</text>
      <text x="240" y="65">Analysis</text>
      <text x="405" y="65">Findings</text>
    </g>
  </svg>`

  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

const meta = {
  title: 'Molecules/Diagram',
  component: UiDiagram,
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Displays a rendered diagram with accessible alternative text and expandable source. Rendering is supplied by the consumer.',
      },
    },
  },
  args: {
    status: 'ready',
    src: diagramImage(480),
    alt: 'Source flows through analysis to findings.',
  },
  render: (args) => ({
    components: { UiDiagram, UiCodeBlock },
    setup: () => ({ args, source }),
    template: `
      <ui-diagram v-bind="args">
        <template #source>
          <ui-code-block :source="source" embedded />
        </template>
      </ui-diagram>
    `,
  }),
} satisfies Meta<typeof UiDiagram>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    await expect(
      canvas.getByRole('img', {
        name: 'Source flows through analysis to findings.',
      }),
    ).toBeVisible()

    const summary = canvas.getByText('Diagram source')
    const code = canvas.getByText(source, {
      normalizer: (value) => value.trim(),
    })

    await expect(code).not.toBeVisible()
    await userEvent.click(summary)
    await expect(code).toBeVisible()
  },
}

export const Loading: Story = {
  args: {
    status: 'loading',
  },
}

export const Unavailable: Story = {
  args: {
    status: 'unavailable',
  },
}

export const Wide: Story = {
  args: {
    src: diagramImage(1600),
  },
}

const verticalSource = `flowchart TD
  A[Source] --> B[Analysis]
  B --> C[Findings]`

const verticalSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="280" viewBox="0 0 180 280">
  <g fill="#e2e8f0" stroke="#64748b">
    <rect x="15" y="10" width="150" height="60" rx="8"/>
    <rect x="15" y="110" width="150" height="60" rx="8"/>
    <rect x="15" y="210" width="150" height="60" rx="8"/>
  </g>
  <g fill="none" stroke="#64748b" stroke-width="2">
    <path d="M90 70V110 M84 102L90 110L96 102"/>
    <path d="M90 170V210 M84 202L90 210L96 202"/>
  </g>
  <g fill="#1e293b" font-family="sans-serif" font-size="14" text-anchor="middle">
    <text x="90" y="45">Source</text>
    <text x="90" y="145">Analysis</text>
    <text x="90" y="245">Findings</text>
  </g>
</svg>`

export const Vertical: Story = {
  args: {
    src: `data:image/svg+xml,${encodeURIComponent(verticalSvg)}`,
  },
  render: (args) => ({
    components: { UiDiagram, UiCodeBlock },
    setup: () => ({ args, source: verticalSource }),
    template: `
      <ui-diagram v-bind="args">
        <template #source>
          <ui-code-block :source="source" embedded />
        </template>
      </ui-diagram>
    `,
  }),
}
