import{n}from"./rolldown-runtime-Dxh6kD9_.js";import{F as c,yt as e}from"./iframe-CQbUwMV_.js";import{a,i,n as s,o,r,t}from"./card-cascade-BmdiHZWP.js";var l,u,d,f,p,m,h,g,_;function v(){return(v=n((()=>{o(),c(),i(),l={title:`Organisms/Cascade Inspector`,component:a,args:{targets:t,modelValue:`card`,disabled:!1,readOnly:!1},render:n=>({components:{UiCascadeInspector:a},setup(){return{args:n,selected:e(n.modelValue)}},template:`
      <div class="cascade-inspector-story">
        <ui-cascade-inspector
          v-model="selected"
          :targets="args.targets"
          :disabled="args.disabled"
          :read-only="args.readOnly"
        />
      </div>
    `})},u={},d={args:{modelValue:`title`}},f={args:{targets:[],modelValue:null}},p={args:{disabled:!0}},m={args:{readOnly:!0}},h={args:{targets:s}},g={args:{targets:r}},_=[`Default`,`ChildElement`,`Empty`,`Disabled`,`ReadOnly`,`EducationalReferences`,`SubstitutedValue`],u.parameters={...u.parameters,docs:{...u.parameters?.docs,source:{originalSource:`{}`,...u.parameters?.docs?.source}}},d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{
  args: { modelValue: 'title' },
}`,...d.parameters?.docs?.source}}},f.parameters={...f.parameters,docs:{...f.parameters?.docs,source:{originalSource:`{
  args: { targets: [], modelValue: null },
}`,...f.parameters?.docs?.source}}},p.parameters={...p.parameters,docs:{...p.parameters?.docs,source:{originalSource:`{
  args: { disabled: true },
}`,...p.parameters?.docs?.source}}},m.parameters={...m.parameters,docs:{...m.parameters?.docs,source:{originalSource:`{
  args: { readOnly: true },
}`,...m.parameters?.docs?.source}}},h.parameters={...h.parameters,docs:{...h.parameters?.docs,source:{originalSource:`{
  args: { targets: cardCascadeTargetsWithReferences },
}`,...h.parameters?.docs?.source}}},g.parameters={...g.parameters,docs:{...g.parameters?.docs,source:{originalSource:`{
  args: {
    targets: cardCascadeTargetsWithSubstitution,
  },
}`,...g.parameters?.docs?.source}}}})))()}v();export{d as ChildElement,u as Default,p as Disabled,h as EducationalReferences,f as Empty,m as ReadOnly,g as SubstitutedValue,_ as __namedExportsOrder,l as default};