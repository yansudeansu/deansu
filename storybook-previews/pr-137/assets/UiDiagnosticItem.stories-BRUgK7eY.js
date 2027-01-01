import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{n as t,t as n}from"./UiText-D_aatlJk.js";import{n as r,t as i}from"./UiSourceLocation-DO4lRgkM.js";import{n as a,t as o}from"./UiDiagnosticItem-Bq8TXQLt.js";var s,c,l,u,d,f,p;function m(){return(m=e((()=>{a(),r(),t(),s={title:`Molecules/Diagnostic Item`,component:o,args:{severity:`warning`,severityLabel:`Warning`,title:`Potentially unresolved custom property`,description:`No definition of --card-color was found in the analyzed workspace.`},render:e=>({components:{UiDiagnosticItem:o,UiSourceLocation:i},setup(){return{args:e}},template:`
      <div class="diagnostic-item-story">
        <ui-diagnostic-item v-bind="args">
          <template #source>
            <ui-source-location label="Card.vue:13:3" read-only />
          </template>
        </ui-diagnostic-item>
      </div>
    `})},c={},l={args:{title:`Missing stylesheet`,description:`Resource missing: ./theme.css`},render:e=>({components:{UiDiagnosticItem:o,UiSourceLocation:i},setup(){return{args:e}},template:`
      <div class="diagnostic-item-story">
        <ui-diagnostic-item v-bind="args">
          <template #source>
            <ui-source-location label="global.css:2:1" read-only />
          </template>
        </ui-diagnostic-item>
      </div>
    `})},u={args:{title:`Potential resource cycle`,description:`global.css → tokens.css → global.css`},render:e=>({components:{UiDiagnosticItem:o,UiSourceLocation:i,UiText:n},setup(){return{args:e}},template:`
      <div class="diagnostic-item-story">
        <ui-diagnostic-item v-bind="args">
          <template #source>
            <ui-source-location label="tokens.css:1:1" read-only />
          </template>
          <template #related>
            <ui-text variant="caption" tone="secondary">
              Related locations
            </ui-text>
            <ui-source-location label="global.css:1:1" read-only />
          </template>
        </ui-diagnostic-item>
      </div>
    `})},d={args:{severity:`info`,severityLabel:`Information`,title:`Dynamic class reference`,description:`The class expression cannot be resolved statically.`}},f={args:{title:`Analysis incomplete`,description:`Some resources could not be analyzed.`},render:e=>({components:{UiDiagnosticItem:o},setup(){return{args:e}},template:`
      <div class="diagnostic-item-story">
        <ui-diagnostic-item v-bind="args" />
      </div>
    `})},p=[`UnresolvedCustomProperty`,`MissingResource`,`RelatedLocations`,`AnalysisLimitation`,`WithoutLocation`],c.parameters={...c.parameters,docs:{...c.parameters?.docs,source:{originalSource:`{}`,...c.parameters?.docs?.source}}},l.parameters={...l.parameters,docs:{...l.parameters?.docs,source:{originalSource:`{
  args: {
    title: 'Missing stylesheet',
    description: 'Resource missing: ./theme.css',
  },
  render: (args) => ({
    components: { UiDiagnosticItem, UiSourceLocation },
    setup() {
      return { args }
    },
    template: \`
      <div class="diagnostic-item-story">
        <ui-diagnostic-item v-bind="args">
          <template #source>
            <ui-source-location label="global.css:2:1" read-only />
          </template>
        </ui-diagnostic-item>
      </div>
    \`,
  }),
}`,...l.parameters?.docs?.source}}},u.parameters={...u.parameters,docs:{...u.parameters?.docs,source:{originalSource:`{
  args: {
    title: 'Potential resource cycle',
    description: 'global.css → tokens.css → global.css',
  },
  render: (args) => ({
    components: { UiDiagnosticItem, UiSourceLocation, UiText },
    setup() {
      return { args }
    },
    template: \`
      <div class="diagnostic-item-story">
        <ui-diagnostic-item v-bind="args">
          <template #source>
            <ui-source-location label="tokens.css:1:1" read-only />
          </template>
          <template #related>
            <ui-text variant="caption" tone="secondary">
              Related locations
            </ui-text>
            <ui-source-location label="global.css:1:1" read-only />
          </template>
        </ui-diagnostic-item>
      </div>
    \`,
  }),
}`,...u.parameters?.docs?.source}}},d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{
  args: {
    severity: 'info',
    severityLabel: 'Information',
    title: 'Dynamic class reference',
    description: 'The class expression cannot be resolved statically.',
  },
}`,...d.parameters?.docs?.source}}},f.parameters={...f.parameters,docs:{...f.parameters?.docs,source:{originalSource:`{
  args: {
    title: 'Analysis incomplete',
    description: 'Some resources could not be analyzed.',
  },
  render: (args) => ({
    components: { UiDiagnosticItem },
    setup() {
      return { args }
    },
    template: \`
      <div class="diagnostic-item-story">
        <ui-diagnostic-item v-bind="args" />
      </div>
    \`,
  }),
}`,...f.parameters?.docs?.source}}}})))()}m();export{d as AnalysisLimitation,l as MissingResource,u as RelatedLocations,c as UnresolvedCustomProperty,f as WithoutLocation,p as __namedExportsOrder,s as default};