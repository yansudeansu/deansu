import{n}from"./rolldown-runtime-Dxh6kD9_.js";import{Mt as i,jt as e}from"./iframe-C9p0QuW1.js";import{n as o,t}from"./UiGraphRelationships-BCslKCrN.js";import{a,r,t as s}from"./card-graph-B0Giwd2A.js";var c,l,u,d,f,p;function m(){return(m=n((()=>{e(),o(),a(),i(),{useArgs:c}=__STORYBOOK_MODULE_PREVIEW_API__,l={title:`Molecules/Graph Relationships`,component:t,args:{nodes:r,edges:s,modelValue:`card`,disabled:!1},render:n=>{let[,i]=c();return{components:{UiGraphRelationships:t},setup(){return{args:n,selectNode:function(n){i({modelValue:n})}}},template:`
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