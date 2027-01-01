import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{Mt as t,jt as n}from"./iframe-DSKNY26s.js";import{n as r,t as i}from"./UiThemeSwitcher-BtMroSUu.js";var a,o,s,c,l,u,d,f,p;function m(){return(m=e((()=>{n(),r(),t(),{useArgs:a}=__STORYBOOK_MODULE_PREVIEW_API__,{fn:o}=__STORYBOOK_MODULE_TEST__,s={title:`Molecules/Theme Switcher`,component:i,parameters:{layout:`centered`,docs:{description:{component:`A specialized segmented control for selecting light, system or dark appearance. Applying and persisting the selected theme is the responsibility of the consuming application.`}}},args:{modelValue:`system`,label:`Theme`,iconOnly:!0,disabled:!1,"onUpdate:modelValue":o()},argTypes:{modelValue:{control:`inline-radio`,options:[`light`,`system`,`dark`],description:`Selected appearance preference.`},label:{control:`text`,description:`Accessible name of the theme selection group.`},iconOnly:{control:`boolean`},disabled:{control:`boolean`},"onUpdate:modelValue":{control:!1}},render:e=>{let[,t]=a();function n(n){t({modelValue:n}),e[`onUpdate:modelValue`]?.(n)}return{components:{UiThemeSwitcher:i},setup:()=>({args:e,updateValue:n}),template:`
        <ui-theme-switcher
          :model-value="args.modelValue"
          :label="args.label"
          :icon-only="args.iconOnly"
          :disabled="args.disabled"
          @update:model-value="updateValue"
        />
      `}}},c={},l={args:{modelValue:`light`}},u={args:{modelValue:`dark`}},d={args:{iconOnly:!1}},f={args:{disabled:!0}},p=[`System`,`Light`,`Dark`,`WithLabels`,`Disabled`],c.parameters={...c.parameters,docs:{...c.parameters?.docs,source:{originalSource:`{}`,...c.parameters?.docs?.source}}},l.parameters={...l.parameters,docs:{...l.parameters?.docs,source:{originalSource:`{
  args: {
    modelValue: 'light',
  },
}`,...l.parameters?.docs?.source}}},u.parameters={...u.parameters,docs:{...u.parameters?.docs,source:{originalSource:`{
  args: {
    modelValue: 'dark',
  },
}`,...u.parameters?.docs?.source}}},d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{
  args: {
    iconOnly: false,
  },
}`,...d.parameters?.docs?.source}}},f.parameters={...f.parameters,docs:{...f.parameters?.docs,source:{originalSource:`{
  args: {
    disabled: true,
  },
}`,...f.parameters?.docs?.source}}}})))()}m();export{u as Dark,f as Disabled,l as Light,c as System,d as WithLabels,p as __namedExportsOrder,s as default};