import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{n as t,t as n}from"./UiIconButton-2_e44zTB.js";import{n as r,t as i}from"./UiPanelHeader-tF0iFqu5.js";var a,o,s,c,l;function u(){return(u=e((()=>{t(),r(),a={title:`Molecules/Panel Header`,component:i,parameters:{layout:`padded`,docs:{description:{component:`A compact semantic panel heading with optional contextual actions.`}}},args:{heading:`Files`,level:2},argTypes:{level:{control:`inline-radio`,options:[1,2,3,4,5,6]}}},o={},s={render:e=>({components:{UiPanelHeader:i,UiIconButton:n},setup:()=>({args:e}),template:`
      <ui-panel-header v-bind="args">
        <template #actions>
          <ui-icon-button icon="file-plus" label="New file" size="sm" />
          <ui-icon-button icon="folder-plus" label="New folder" size="sm" />
          <ui-icon-button icon="edit" label="Rename selected item" size="sm" />
          <ui-icon-button icon="trash" label="Delete selected item" size="sm" />
        </template>
      </ui-panel-header>
    `})},c={args:{heading:`Analysis`},render:e=>({components:{UiPanelHeader:i,UiIconButton:n},setup:()=>({args:e}),template:`
      <ui-panel-header v-bind="args">
        <template #actions>
          <ui-icon-button icon="maximize" label="Expand analysis" size="sm" />
        </template>
      </ui-panel-header>
    `})},l=[`Default`,`FileActions`,`Analysis`],o.parameters={...o.parameters,docs:{...o.parameters?.docs,source:{originalSource:`{}`,...o.parameters?.docs?.source}}},s.parameters={...s.parameters,docs:{...s.parameters?.docs,source:{originalSource:`{
  render: (args) => ({
    components: { UiPanelHeader, UiIconButton },
    setup: () => ({ args }),
    template: \`
      <ui-panel-header v-bind="args">
        <template #actions>
          <ui-icon-button icon="file-plus" label="New file" size="sm" />
          <ui-icon-button icon="folder-plus" label="New folder" size="sm" />
          <ui-icon-button icon="edit" label="Rename selected item" size="sm" />
          <ui-icon-button icon="trash" label="Delete selected item" size="sm" />
        </template>
      </ui-panel-header>
    \`,
  }),
}`,...s.parameters?.docs?.source}}},c.parameters={...c.parameters,docs:{...c.parameters?.docs,source:{originalSource:`{
  args: {
    heading: 'Analysis',
  },
  render: (args) => ({
    components: { UiPanelHeader, UiIconButton },
    setup: () => ({ args }),
    template: \`
      <ui-panel-header v-bind="args">
        <template #actions>
          <ui-icon-button icon="maximize" label="Expand analysis" size="sm" />
        </template>
      </ui-panel-header>
    \`,
  }),
}`,...c.parameters?.docs?.source}}}})))()}u();export{c as Analysis,o as Default,s as FileActions,l as __namedExportsOrder,a as default};