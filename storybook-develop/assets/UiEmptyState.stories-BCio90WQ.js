import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{n as t,t as n}from"./UiButton-D0Bt0ur4.js";import{n as r,t as i}from"./UiIcon-DrSEIQBh.js";import{n as a,t as o}from"./UiEmptyState-BpXHECKW.js";var s,c,l,u,d,f;function p(){return(p=e((()=>{t(),a(),r(),s={title:`Molecules/Empty State`,component:o,parameters:{layout:`centered`,docs:{description:{component:`An empty state with a semantic heading, optional decorative icon, description and contextual actions.`}}},args:{heading:`No files yet`,level:2,description:`Create a file to start your workspace.`},argTypes:{level:{control:`inline-radio`,options:[1,2,3,4,5,6]}}},c={args:{icon:`folder-open`}},l={},u={args:{icon:`folder-open`},render:e=>({components:{UiEmptyState:o,UiButton:n,UiIcon:i},setup:()=>({args:e}),template:`
      <ui-empty-state v-bind="args">
        <template #actions>
          <ui-button variant="outline" size="sm">
            <ui-icon name="plus" size="sm" />
            New file
          </ui-button>
        </template>
      </ui-empty-state>
    `})},d={args:{heading:`No file open`,description:`Create a file or explore an example.`,icon:`file`},render:e=>({components:{UiEmptyState:o,UiButton:n},setup:()=>({args:e}),template:`
      <ui-empty-state v-bind="args">
        <template #actions>
          <ui-button variant="outline" size="sm">
            Load example
          </ui-button>
        </template>
      </ui-empty-state>
    `})},f=[`Default`,`WithoutIcon`,`FileExplorer`,`SourceEditor`],c.parameters={...c.parameters,docs:{...c.parameters?.docs,source:{originalSource:`{
  args: {
    icon: 'folder-open',
  },
}`,...c.parameters?.docs?.source}}},l.parameters={...l.parameters,docs:{...l.parameters?.docs,source:{originalSource:`{}`,...l.parameters?.docs?.source}}},u.parameters={...u.parameters,docs:{...u.parameters?.docs,source:{originalSource:`{
  args: { icon: 'folder-open' },
  render: (args) => ({
    components: { UiEmptyState, UiButton, UiIcon },
    setup: () => ({ args }),
    template: \`
      <ui-empty-state v-bind="args">
        <template #actions>
          <ui-button variant="outline" size="sm">
            <ui-icon name="plus" size="sm" />
            New file
          </ui-button>
        </template>
      </ui-empty-state>
    \`,
  }),
}`,...u.parameters?.docs?.source}}},d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{
  args: {
    heading: 'No file open',
    description: 'Create a file or explore an example.',
    icon: 'file',
  },
  render: (args) => ({
    components: { UiEmptyState, UiButton },
    setup: () => ({ args }),
    template: \`
      <ui-empty-state v-bind="args">
        <template #actions>
          <ui-button variant="outline" size="sm">
            Load example
          </ui-button>
        </template>
      </ui-empty-state>
    \`,
  }),
}`,...d.parameters?.docs?.source}}}})))()}p();export{c as Default,u as FileExplorer,d as SourceEditor,l as WithoutIcon,f as __namedExportsOrder,s as default};