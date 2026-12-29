import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{n as t,t as n}from"./UiButton-DNBuim_6.js";import{n as r,t as i}from"./UiIcon-B8ihGPWv.js";import{n as a,t as o}from"./UiWorkspaceToolbar-Bb6p4i1M.js";var s,c,l,u;function d(){return(d=e((()=>{t(),r(),a(),s={title:`Molecules/Workspace Toolbar`,component:o,parameters:{layout:`padded`},args:{heading:`Workspace`,level:2},render:e=>({components:{UiButton:n,UiIcon:i,UiWorkspaceToolbar:o},setup(){return{args:e}},template:`
      <ui-workspace-toolbar v-bind="args">
        <template #actions>
          <ui-button variant="ghost" size="sm">
            <ui-icon name="plus" size="sm" />
            New workspace
          </ui-button>

          <ui-button variant="outline" size="sm">
            <ui-icon name="folder-open" size="sm" />
            Load example
          </ui-button>

          <ui-button variant="outline" size="sm">
            <ui-icon name="monitor" size="sm" />
            Preview
          </ui-button>
        </template>
      </ui-workspace-toolbar>
    `})},c={},l={render:e=>({components:{UiWorkspaceToolbar:o},setup(){return{args:e}},template:`<ui-workspace-toolbar v-bind="args" />`})},u=[`Default`,`WithoutActions`],c.parameters={...c.parameters,docs:{...c.parameters?.docs,source:{originalSource:`{}`,...c.parameters?.docs?.source}}},l.parameters={...l.parameters,docs:{...l.parameters?.docs,source:{originalSource:`{
  render: (args) => ({
    components: { UiWorkspaceToolbar },
    setup() {
      return { args }
    },
    template: '<ui-workspace-toolbar v-bind="args" />',
  }),
}`,...l.parameters?.docs?.source}}}})))()}d();export{c as Default,l as WithoutActions,u as __namedExportsOrder,s as default};