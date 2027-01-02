import{n}from"./rolldown-runtime-Dxh6kD9_.js";import{a,i,n as e,o,r,t}from"./card-diagnostics-D3lmlbD4.js";var s,c,l,u,d,f;function p(){return(p=n((()=>{o(),r(),s={title:`Organisms/Diagnostics Panel`,component:a,args:{diagnostics:i,summaries:e,level:3,disabled:!1},render:n=>({components:{UiDiagnosticsPanel:a},setup(){return{args:n}},template:`
      <div class="diagnostics-panel-story">
        <ui-diagnostics-panel v-bind="args" />
      </div>
    `})},c={},l={args:{diagnostics:t}},u={args:{diagnostics:[]}},d={args:{disabled:!0}},f=[`Default`,`Card`,`CleanWorkspace`,`Disabled`],c.parameters={...c.parameters,docs:{...c.parameters?.docs,source:{originalSource:`{}`,...c.parameters?.docs?.source}}},l.parameters={...l.parameters,docs:{...l.parameters?.docs,source:{originalSource:`{
  args: {
    diagnostics: cardDiagnostics,
  },
}`,...l.parameters?.docs?.source}}},u.parameters={...u.parameters,docs:{...u.parameters?.docs,source:{originalSource:`{
  args: {
    diagnostics: [],
  },
}`,...u.parameters?.docs?.source}}},d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{
  args: {
    disabled: true,
  },
}`,...d.parameters?.docs?.source}}}})))()}p();export{l as Card,u as CleanWorkspace,c as Default,d as Disabled,f as __namedExportsOrder,s as default};