import type { PlaygroundSources } from './analysis.js'
import {
  addPlaygroundStylesheet,
  createPlaygroundWorkspace,
  updatePlaygroundFile,
  type PlaygroundWorkspace,
} from './workspace.js'

export interface PlaygroundExample {
  readonly id: string
  readonly title: string
  readonly workspace: PlaygroundWorkspace
  readonly sources: PlaygroundSources
}

interface ExampleStylesheet {
  readonly name: string
  readonly content: string
}

interface ExampleDefinition {
  readonly id: string
  readonly title: string
  readonly html: string
  readonly stylesheets: readonly [ExampleStylesheet, ...ExampleStylesheet[]]
}

/**
 * Builds an example using the same workspace operations as the editor.
 */
function defineExample(definition: ExampleDefinition): PlaygroundExample {
  const { id, title, html, stylesheets } = definition
  const imports = stylesheets.map(({ name }) => `@import './${name}';`).join('\n')

  let workspace = createPlaygroundWorkspace()

  workspace = updatePlaygroundFile(workspace, 1, html)
  workspace = updatePlaygroundFile(workspace, 2, imports)

  for (const stylesheet of stylesheets) {
    const fileId = workspace.nextFileId

    workspace = addPlaygroundStylesheet(workspace, stylesheet.name)
    workspace = updatePlaygroundFile(workspace, fileId, stylesheet.content)
  }

  return {
    id,
    title,
    workspace,
    // Preserve the single-stylesheet editor during workspace migration.
    sources: {
      html,
      css: stylesheets.map((stylesheet) => stylesheet.content).join('\n\n'),
    },
  }
}

export const cascadeExample = defineExample({
  id: 'cascade',
  title: 'Buttons',
  html: `<article class="button-group">
  <h2>Buttons</h2>
  <p>Choose an action.</p>

  <div class="actions">
    <button class="button primary" type="button">
      Primary
    </button>

    <button class="button" type="button">
      Secondary
    </button>

    <button class="button outline" type="button">
      Outline
    </button>

    <button class="button" type="button" disabled>
      Disabled
    </button>
  </div>
</article>`,
  stylesheets: [
    {
      name: 'tokens.css',
      content: `:root {
  --color-primary: #195fa3;
  --color-primary-hover: #124778;
  --color-secondary: #505e70;
}`,
    },
    {
      name: 'global.css',
      content: `* {
  box-sizing: border-box;
}

body {
  margin: 0;
  padding: 32px;
  background: light-dark(#edf2f6, #0f141c);
  color: light-dark(#141c25, #edf1f6);
  font-family: system-ui, sans-serif;
}

.button-group h2 {
  margin: 0;
  font-size: 24px;
}

.button-group p {
  margin: 8px 0 24px;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}`,
    },
    {
      name: 'buttons.css',
      content: `.button {
  padding: 10px 16px;
  border: 0;
  border-radius: 8px;
  background-color: var(--color-secondary);
  color: white;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.button.primary {
  background-color: var(--color-primary);
}

.button.primary:hover {
  background-color: var(--color-primary-hover);
}

.button.outline {
  --color-secondary: transparent;
  color: light-dark(#195fa3, #a3cbf9);
  box-shadow: inset 0 0 0 1px currentColor;
}

.button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}`,
    },
  ],
})

export const notificationExample = defineExample({
  id: 'notifications',
  title: 'Alerts',
  html: `<section class="alerts">
  <div class="notification success">
    <strong>Success</strong>
    <p>Changes saved.</p>
  </div>

  <div class="notification warning">
    <strong>Warning</strong>
    <p>Review your changes.</p>
  </div>

  <div class="notification error">
    <strong>Error</strong>
    <p>Something went wrong.</p>
  </div>
</section>`,
  stylesheets: [
    {
      name: 'global.css',
      content: `* {
  box-sizing: border-box;
}

body {
  margin: 0;
  padding: 24px;
  background: light-dark(#edf2f6, #0f141c);
  color: light-dark(#141c25, #edf1f6);
  font-family: system-ui, sans-serif;
}`,
    },
    {
      name: 'alerts.css',
      content: `.alerts {
  display: grid;
  gap: 12px;
}

.notification {
  padding: 16px 20px;
  border-inline-start: 4px solid currentColor;
  border-radius: 8px;
  background-color: light-dark(white, #181f29);
  color: light-dark(#505e70, #c1ccd8);
}

.notification strong {
  font-size: 16px;
}

.notification p {
  margin: 4px 0 0;
  font-size: 14px;
  line-height: 1.5;
}`,
    },
    {
      name: 'variants.css',
      content: `.notification.success {
  background-color: light-dark(#e2f5eb, #102d23);
  color: light-dark(#176640, #8ee3b3);
}

.notification.warning {
  background-color: light-dark(#fff0d6, #332710);
  color: light-dark(#884600, #ffd08a);
}

.notification.error {
  background-color: light-dark(#fce6e8, #351b24);
  color: light-dark(#a52535, #ffa1ad);
}`,
    },
  ],
})

export const themeExample = defineExample({
  id: 'theme',
  title: 'Theme',
  html: `<section class="theme">
  <h2>Colour palette</h2>

  <ul class="palette">
    <li>
      <span class="swatch primary"></span>
      Primary
    </li>
    <li>
      <span class="swatch secondary"></span>
      Secondary
    </li>
    <li>
      <span class="swatch surface"></span>
      Surface
    </li>
    <li>
      <span class="swatch text"></span>
      Text
    </li>
  </ul>

  <button class="action" type="button">
    Apply theme
  </button>
</section>`,
  stylesheets: [
    {
      name: 'tokens.css',
      content: `:root {
  --blue: #195fa3;
  --brand: var(--blue);
  --action: var(--brand);

  --secondary: #64748b;
  --surface: light-dark(white, #181f29);
  --text: light-dark(#141c25, #edf1f6);

  --radius-card: var(--radius-panel);
  --radius-panel: var(--radius-card);
}`,
    },
    {
      name: 'global.css',
      content: `* {
  box-sizing: border-box;
}

body {
  margin: 0;
  padding: 24px;
  background: light-dark(#edf2f6, #0f141c);
  color: var(--text);
  font-family: system-ui, sans-serif;
}`,
    },
    {
      name: 'palette.css',
      content: `.theme h2 {
  margin: 0;
  font-size: 24px;
}

.palette {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(80px, 1fr));
  gap: 16px;
  margin: 24px 0;
  padding: 0;
  list-style: none;
}

.palette li {
  font-size: 14px;
  font-weight: 500;
}

.swatch {
  display: block;
  height: 80px;
  margin-bottom: 8px;
  border: 1px solid var(--swatch-border, light-dark(#c1ccd8, #505e70));
  border-radius: var(--radius-card, 12px);
}

.primary {
  background-color: var(--brand);
}

.secondary {
  background-color: var(--secondary);
}

.surface {
  background-color: var(--surface);
}

.text {
  background-color: var(--text);
}

.action {
  padding: 10px 16px;
  border: 0;
  border-radius: var(--button-radius, 8px);
  background-color: var(--action);
  color: white;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.action:hover {
  background-color: var(--action-hover, #10467a);
}`,
    },
  ],
})

export const playgroundExamples: readonly PlaygroundExample[] = [
  cascadeExample,
  notificationExample,
  themeExample,
]
