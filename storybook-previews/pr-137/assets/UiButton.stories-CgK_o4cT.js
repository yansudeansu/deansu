import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{Mt as t,jt as n}from"./iframe-CDWRA6-l.js";import{n as r,t as i}from"./UiButton-DNBuim_6.js";import{n as a,t as o}from"./UiIcon-B8ihGPWv.js";var s,c,l,u,d,f,p,m,h,g,_,v;function y(){return(y=e((()=>{n(),r(),a(),t(),{fn:s}=__STORYBOOK_MODULE_TEST__,c={title:`Atoms/Button`,component:i,parameters:{layout:`centered`,docs:{description:{component:`A native button for triggering actions.`}}},args:{label:`Analyze styles`,variant:`primary`,size:`md`,type:`button`,disabled:!1,iconOnly:!1,onClick:s()},argTypes:{label:{control:`text`,description:`Button content or accessible name when using an icon.`,table:{category:`Story`}},variant:{control:`select`,options:[`primary`,`secondary`,`outline`,`ghost`,`danger`]},size:{control:`inline-radio`,options:[`sm`,`md`,`lg`]},type:{control:`inline-radio`,options:[`button`,`submit`,`reset`]},disabled:{control:`boolean`},iconOnly:{control:`boolean`},onClick:{control:!1}},render:e=>({components:{UiButton:i,UiIcon:o},setup:()=>({args:e}),template:`
      <ui-button
        :variant="args.variant"
        :size="args.size"
        :type="args.type"
        :disabled="args.disabled"
        :icon-only="args.iconOnly"
        :aria-label="args.iconOnly ? args.label : undefined"
        @click="args.onClick"
      >
        <ui-icon v-if="args.iconOnly" name="search" />
        <template v-else>{{ args.label }}</template>
      </ui-button>
    `})},l={},u={args:{variant:`secondary`,label:`Save changes`}},d={args:{variant:`outline`,label:`View results`}},f={args:{variant:`ghost`,label:`Cancel`}},p={args:{variant:`danger`,label:`Delete project`}},m={args:{size:`sm`}},h={args:{size:`lg`}},g={args:{disabled:!0}},_={args:{variant:`ghost`,iconOnly:!0,label:`Search`}},v=[`Primary`,`Secondary`,`Outline`,`Ghost`,`Danger`,`Small`,`Large`,`Disabled`,`IconOnly`],l.parameters={...l.parameters,docs:{...l.parameters?.docs,source:{originalSource:`{}`,...l.parameters?.docs?.source}}},u.parameters={...u.parameters,docs:{...u.parameters?.docs,source:{originalSource:`{
  args: {
    variant: 'secondary',
    label: 'Save changes',
  },
}`,...u.parameters?.docs?.source}}},d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{
  args: {
    variant: 'outline',
    label: 'View results',
  },
}`,...d.parameters?.docs?.source}}},f.parameters={...f.parameters,docs:{...f.parameters?.docs,source:{originalSource:`{
  args: {
    variant: 'ghost',
    label: 'Cancel',
  },
}`,...f.parameters?.docs?.source}}},p.parameters={...p.parameters,docs:{...p.parameters?.docs,source:{originalSource:`{
  args: {
    variant: 'danger',
    label: 'Delete project',
  },
}`,...p.parameters?.docs?.source}}},m.parameters={...m.parameters,docs:{...m.parameters?.docs,source:{originalSource:`{
  args: {
    size: 'sm',
  },
}`,...m.parameters?.docs?.source}}},h.parameters={...h.parameters,docs:{...h.parameters?.docs,source:{originalSource:`{
  args: {
    size: 'lg',
  },
}`,...h.parameters?.docs?.source}}},g.parameters={...g.parameters,docs:{...g.parameters?.docs,source:{originalSource:`{
  args: {
    disabled: true,
  },
}`,...g.parameters?.docs?.source}}},_.parameters={..._.parameters,docs:{..._.parameters?.docs,source:{originalSource:`{
  args: {
    variant: 'ghost',
    iconOnly: true,
    label: 'Search',
  },
}`,..._.parameters?.docs?.source}}}})))()}y();export{p as Danger,g as Disabled,f as Ghost,_ as IconOnly,h as Large,d as Outline,l as Primary,u as Secondary,m as Small,v as __namedExportsOrder,c as default};