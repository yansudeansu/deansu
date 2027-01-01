import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{n as t,t as n}from"./UiText-D_aatlJk.js";import{n as r,t as i}from"./UiWorkspaceStatusBar-Cs1LP6MV.js";var a,o,s,c,l,u;function d(){return(d=e((()=>{t(),r(),a={title:`Molecules/Workspace Status Bar`,component:i,parameters:{layout:`padded`},args:{files:`4 files`,language:`Vue`,status:`Analysis ready`},render:e=>({components:{UiText:n,UiWorkspaceStatusBar:i},setup(){return{args:e}},template:`
      <ui-workspace-status-bar>
        <ui-text as="span" variant="caption" tone="secondary">
          {{ args.files }}
        </ui-text>

        <ui-text
          v-if="args.language"
          as="span"
          variant="caption"
          tone="secondary"
        >
          {{ args.language }}
        </ui-text>

        <ui-text
          as="span"
          variant="caption"
          tone="secondary"
          role="status"
        >
          {{ args.status }}
        </ui-text>

        <template #trailing>
          <ui-text as="span" variant="caption" tone="secondary">
            Local analysis, no code execution
          </ui-text>
        </template>
      </ui-workspace-status-bar>
    `})},o={},s={args:{files:`0 files`,language:``,status:`No documents`}},c={args:{status:`Analyzing documents…`}},l={args:{status:`Analysis failed`}},u=[`Default`,`Empty`,`Analyzing`,`Error`],o.parameters={...o.parameters,docs:{...o.parameters?.docs,source:{originalSource:`{}`,...o.parameters?.docs?.source}}},s.parameters={...s.parameters,docs:{...s.parameters?.docs,source:{originalSource:`{
  args: {
    files: '0 files',
    language: '',
    status: 'No documents',
  },
}`,...s.parameters?.docs?.source}}},c.parameters={...c.parameters,docs:{...c.parameters?.docs,source:{originalSource:`{
  args: {
    status: 'Analyzing documents…',
  },
}`,...c.parameters?.docs?.source}}},l.parameters={...l.parameters,docs:{...l.parameters?.docs,source:{originalSource:`{
  args: {
    status: 'Analysis failed',
  },
}`,...l.parameters?.docs?.source}}}})))()}d();export{c as Analyzing,o as Default,s as Empty,l as Error,u as __namedExportsOrder,a as default};