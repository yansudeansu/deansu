import { defineMetadata } from 'html-validate'
import { iconPaths } from './packages/ui/src/atoms/icon/paths.ts'

const buttonAttributes = {
  variant: {
    enum: ['primary', 'secondary', 'outline', 'ghost', 'danger'],
  },
  size: {
    enum: ['sm', 'md', 'lg'],
  },
  type: {
    required: false,
    enum: ['button', 'submit', 'reset'],
  },
}

const iconNames = Object.keys(iconPaths)
const themePreferences = ['light', 'system', 'dark']

function isSubmitButton(node) {
  return node.matches('[type="submit"]')
}

export default defineMetadata({
  'ui-file-tabs': {
    inherit: 'div',
    attributes: {
      'model-value': {},
      files: { required: true },
      label: { required: true },
      'validate-rename': {},
    },
  },
  'ui-dialog': {
    inherit: 'div',
    attributes: {
      open: { boolean: true },
      heading: { required: true },
      description: {},
    },
  },
  'playground-source-location': {
    flow: true,
    phrasing: true,
    interactive: true,
    textContent: 'none',
    attributes: {
      location: { required: true },
      disabled: { boolean: true },
      'read-only': { boolean: true },
    },
  },
  'playground-cascade': {
    inherit: 'div',
    attributes: {
      result: { required: true },
      disabled: { boolean: true },
      preview: {},
    },
  },
  'ui-badge': {
    inherit: 'span',
    attributes: {
      variant: {
        enum: ['neutral', 'primary', 'secondary', 'success', 'info', 'warning', 'error'],
      },
      monospace: { boolean: true },
    },
  },
  'ui-button': {
    inherit: 'button',
    submitButton: isSubmitButton,
    attributes: {
      ...buttonAttributes,
      'icon-only': { boolean: true },
      'aria-label': {},
    },
  },
  'ui-heading': {
    flow: true,
    heading: true,
    permittedContent: ['@phrasing'],
    attributes: {
      level: {
        required: true,
        enum: ['1', '2', '3', '4', '5', '6'],
      },
      variant: { enum: ['default', 'display'] },
    },
  },
  'ui-icon': {
    inherit: 'span',
    attributes: {
      name: { required: true, enum: iconNames },
      size: { enum: ['sm', 'md', 'lg'] },
    },
  },
  'ui-icon-button': {
    inherit: 'button',
    submitButton: isSubmitButton,
    textContent: 'none',
    attributes: {
      ...buttonAttributes,
      icon: { required: true, enum: iconNames },
      label: {
        required: true,
        enum: [{ name: 'non-empty label', pattern: /\S/ }],
      },
    },
  },
  'ui-input': {
    inherit: 'input',
    void: false,
    attributes: {
      'model-value': {},
      type: {
        required: false,
        enum: ['text', 'search', 'email', 'password', 'tel', 'url'],
      },
    },
  },
  'ui-link': {
    inherit: 'a',
    attributes: {
      href: { required: true },
      variant: { enum: ['text', 'primary'] },
    },
  },
  'ui-text': {
    flow: true,
    phrasing: (node) => node.matches('[as="span"]'),
    permittedContent: ['@phrasing'],
    attributes: {
      as: { enum: ['p', 'span'] },
      variant: { enum: ['body', 'lead', 'label', 'caption', 'code', 'inherit'] },
      tone: { enum: ['default', 'secondary', 'muted'] },
    },
  },
  'ui-tooltip': {
    inherit: 'span',
    attributes: {
      text: { required: true },
      placement: { enum: ['top', 'bottom'] },
      'open-delay': {},
      disabled: { boolean: true },
      decorative: { boolean: true },
    },
  },
  'ui-code-editor': {
    inherit: 'div',
    textContent: 'none',
    attributes: {
      'model-value': {},
      label: { required: true },
      language: { enum: ['text', 'html', 'css'] },
      'read-only': { boolean: true },
      wrap: { boolean: true },
      fill: { boolean: true },
    },
  },
  'playground-preview': {
    inherit: 'div',
    textContent: 'none',
    attributes: {
      sources: { required: true },
    },
  },
  'playground-analysis-results': {
    inherit: 'div',
    textContent: 'none',
    attributes: {
      result: {},
      status: { enum: ['pending', 'ready', 'error'] },
    },
  },
  'ui-code-block': {
    inherit: 'figure',
    attributes: {
      source: { required: true },
      filename: {},
      embedded: { boolean: true },
    },
  },
  'ui-details': {
    flow: true,
    attributes: {
      summary: {},
      name: {},
      open: { boolean: true },
    },
  },
  'ui-logo': {
    inherit: 'span',
    attributes: {
      name: { required: true },
    },
  },
  'ui-segmented-control': {
    flow: true,
    textContent: 'none',
    attributes: {
      'model-value': {},
      options: { required: true },
      label: { required: true },
      'icon-only': { boolean: true },
      disabled: { boolean: true },
    },
  },
  'ui-theme-switcher': {
    flow: true,
    textContent: 'none',
    attributes: {
      'model-value': { enum: themePreferences },
      label: {},
      'icon-only': { boolean: true },
      disabled: { boolean: true },
    },
  },
  'ui-graph-node': {
    inherit: 'button',
    textContent: 'none',
    attributes: {
      item: { required: true },
      selected: { required: true },
      muted: { required: true },
      tabbable: { required: true },
      disabled: { boolean: true },
    },
  },
  'ui-graph-edge-label': {
    inherit: 'div',
    textContent: 'none',
    attributes: {
      edge: { required: true },
      position: { required: true },
      muted: { required: true },
      visible: { boolean: true },
    },
  },
  'ui-dependency-graph': {
    inherit: 'div',
    attributes: {
      nodes: { required: true },
      edges: { required: true },
      'model-value': {},
      label: { required: true },
      disabled: { boolean: true },
      expandable: { boolean: true },
      expanded: { boolean: true },
      'empty-message': {},
    },
  },
  'ui-feature-grid': {
    inherit: 'section',
    attributes: {
      title: { required: true },
      features: { required: true },
    },
  },
  'ui-footer': {
    inherit: 'footer',
  },
  'ui-header': {
    inherit: 'header',
    attributes: {
      links: {},
      'navigation-label': {},
    },
  },
  'ui-hero': {
    inherit: 'section',
    attributes: {
      title: { required: true },
      description: {},
    },
  },
  'ui-search': {
    inherit: 'div',
    attributes: {
      'model-value': {},
      results: { required: true },
      label: { required: true },
      placeholder: {},
      'empty-message': {},
      shortcut: { boolean: true },
    },
  },
  'ui-sidebar': {
    inherit: 'nav',
    attributes: {
      groups: { required: true },
      'navigation-label': {},
      'current-href': {},
    },
  },
  'ui-page-layout': {
    inherit: 'div',
    attributes: {
      'main-id': {},
    },
  },
  'ui-sidebar-layout': {
    inherit: 'div',
  },
  'analysis-preview': {
    inherit: 'div',
  },
  'documentation-search': {
    inherit: 'div',
  },
  'logo-icon': {
    inherit: 'span',
  },
  'markdown-content': {
    inherit: 'div',
    attributes: {
      source: { required: true },
    },
  },
})
