import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{Mt as t,jt as n}from"./iframe-B4t-Affk.js";import{n as r,t as i}from"./UiInput-D1ubyv-y.js";var a,o,s,c,l,u,d,f,p,m,h,g;function _(){return(_=e((()=>{n(),r(),t(),{useArgs:a}=__STORYBOOK_MODULE_PREVIEW_API__,{fn:o}=__STORYBOOK_MODULE_TEST__,s={title:`Atoms/Input`,component:i,parameters:{layout:`centered`,docs:{description:{component:`A native input with controlled value updates. Provide an accessible label through the surrounding form or accessibility attributes.`}}},args:{label:`CSS selector`,placeholder:`.button`,modelValue:``,type:`text`,disabled:!1,"onUpdate:modelValue":o()},argTypes:{label:{control:`text`,description:`Accessible label supplied by the containing form.`,table:{category:`Story`}},placeholder:{control:`text`,description:`Native input placeholder.`,table:{category:`Story`}},modelValue:{control:`text`},type:{control:`select`,options:[`text`,`search`,`email`,`password`,`tel`,`url`]},disabled:{control:`boolean`},"onUpdate:modelValue":{control:!1}},render:e=>{let[,t]=a();function n(n){t({modelValue:n}),e[`onUpdate:modelValue`]?.(n)}return{components:{UiInput:i},setup:()=>({args:e,updateValue:n}),template:`
        <label>
          <span>{{ args.label }}</span>
          <ui-input
            :model-value="args.modelValue"
            :type="args.type"
            :disabled="args.disabled"
            :placeholder="args.placeholder"
            @update:model-value="updateValue"
          />
        </label>
      `}}},c={},l={args:{modelValue:`.button`}},u={args:{type:`search`,label:`Search documentation`,placeholder:`Search docs`}},d={args:{type:`email`,label:`Email address`,placeholder:`name@example.com`}},f={args:{type:`password`,label:`Password`,placeholder:`Enter password`}},p={args:{type:`tel`,label:`Phone number`,placeholder:`+46`}},m={args:{type:`url`,label:`Website`,placeholder:`https://deansu.jp`}},h={args:{disabled:!0,modelValue:`.button`}},g=[`Text`,`Filled`,`Search`,`Email`,`Password`,`Telephone`,`URL`,`Disabled`],c.parameters={...c.parameters,docs:{...c.parameters?.docs,source:{originalSource:`{}`,...c.parameters?.docs?.source}}},l.parameters={...l.parameters,docs:{...l.parameters?.docs,source:{originalSource:`{
  args: {
    modelValue: '.button',
  },
}`,...l.parameters?.docs?.source}}},u.parameters={...u.parameters,docs:{...u.parameters?.docs,source:{originalSource:`{
  args: {
    type: 'search',
    label: 'Search documentation',
    placeholder: 'Search docs',
  },
}`,...u.parameters?.docs?.source}}},d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{
  args: {
    type: 'email',
    label: 'Email address',
    placeholder: 'name@example.com',
  },
}`,...d.parameters?.docs?.source}}},f.parameters={...f.parameters,docs:{...f.parameters?.docs,source:{originalSource:`{
  args: {
    type: 'password',
    label: 'Password',
    placeholder: 'Enter password',
  },
}`,...f.parameters?.docs?.source}}},p.parameters={...p.parameters,docs:{...p.parameters?.docs,source:{originalSource:`{
  args: {
    type: 'tel',
    label: 'Phone number',
    placeholder: '+46',
  },
}`,...p.parameters?.docs?.source}}},m.parameters={...m.parameters,docs:{...m.parameters?.docs,source:{originalSource:`{
  args: {
    type: 'url',
    label: 'Website',
    placeholder: 'https://deansu.jp',
  },
}`,...m.parameters?.docs?.source}}},h.parameters={...h.parameters,docs:{...h.parameters?.docs,source:{originalSource:`{
  args: {
    disabled: true,
    modelValue: '.button',
  },
}`,...h.parameters?.docs?.source}}}})))()}_();export{h as Disabled,d as Email,l as Filled,f as Password,u as Search,p as Telephone,c as Text,m as URL,g as __namedExportsOrder,s as default};