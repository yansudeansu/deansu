import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{Mt as t,jt as n}from"./iframe-CDWRA6-l.js";import{n as r,t as i}from"./UiGraphRelationships-Bo4X-613.js";import{a,r as o,t as s}from"./card-graph-DKtlNSYP.js";var c,l,u,d,f,p;function m(){return(m=e((()=>{n(),r(),a(),t(),{useArgs:c}=__STORYBOOK_MODULE_PREVIEW_API__,l={title:`Molecules/Graph Relationships`,component:i,args:{nodes:o,edges:s,modelValue:`card`,disabled:!1},render:e=>{let[,t]=c();return{components:{UiGraphRelationships:i},setup(){return{args:e,selectNode:function(e){t({modelValue:e})}}},template:`
        <ui-graph-relationships
          v-bind="args"
          @update:model-value="selectNode"
        />
      `}}},u={},d={args:{modelValue:null}},f={args:{disabled:!0}},p=[`Default`,`WithoutSelection`,`Disabled`],u.parameters={...u.parameters,docs:{...u.parameters?.docs,source:{originalSource:`{}`,...u.parameters?.docs?.source}}},d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{
  args: {
    modelValue: null,
  },
}`,...d.parameters?.docs?.source}}},f.parameters={...f.parameters,docs:{...f.parameters?.docs,source:{originalSource:`{
  args: {
    disabled: true,
  },
}`,...f.parameters?.docs?.source}}}})))()}m();export{u as Default,f as Disabled,d as WithoutSelection,p as __namedExportsOrder,l as default};