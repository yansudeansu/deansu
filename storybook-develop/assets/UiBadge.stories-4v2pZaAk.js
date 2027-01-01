import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{n as t,t as n}from"./UiBadge-8GW5-dIU.js";var r,i,a,o,s,c,l,u,d,f;function p(){return(p=e((()=>{t(),r={title:`Atoms/Badge`,component:n,parameters:{layout:`centered`,docs:{description:{component:`A compact visual indicator for categories, statuses and technical identifiers.`}}},args:{content:`CSS`,variant:`neutral`,monospace:!1},argTypes:{content:{control:`text`,description:`Content of the default slot.`,table:{category:`Story`}},variant:{control:`select`,options:[`neutral`,`primary`,`secondary`,`success`,`info`,`warning`,`error`]},monospace:{control:`boolean`}},render:e=>({components:{UiBadge:n},setup:()=>({args:e}),template:`
      <ui-badge :variant="args.variant" :monospace="args.monospace">
        {{ args.content }}
      </ui-badge>
    `})},i={},a={args:{variant:`primary`,content:`Class`}},o={args:{variant:`secondary`,content:`HTML`}},s={args:{variant:`success`,content:`Resolved`}},c={args:{variant:`info`,content:`Reference`}},l={args:{variant:`warning`,content:`Potential conflict`}},u={args:{variant:`error`,content:`Unresolved`}},d={args:{content:`.button`,monospace:!0}},f=[`Neutral`,`Primary`,`Secondary`,`Success`,`Info`,`Warning`,`Error`,`Monospace`],i.parameters={...i.parameters,docs:{...i.parameters?.docs,source:{originalSource:`{}`,...i.parameters?.docs?.source}}},a.parameters={...a.parameters,docs:{...a.parameters?.docs,source:{originalSource:`{
  args: {
    variant: 'primary',
    content: 'Class',
  },
}`,...a.parameters?.docs?.source}}},o.parameters={...o.parameters,docs:{...o.parameters?.docs,source:{originalSource:`{
  args: {
    variant: 'secondary',
    content: 'HTML',
  },
}`,...o.parameters?.docs?.source}}},s.parameters={...s.parameters,docs:{...s.parameters?.docs,source:{originalSource:`{
  args: {
    variant: 'success',
    content: 'Resolved',
  },
}`,...s.parameters?.docs?.source}}},c.parameters={...c.parameters,docs:{...c.parameters?.docs,source:{originalSource:`{
  args: {
    variant: 'info',
    content: 'Reference',
  },
}`,...c.parameters?.docs?.source}}},l.parameters={...l.parameters,docs:{...l.parameters?.docs,source:{originalSource:`{
  args: {
    variant: 'warning',
    content: 'Potential conflict',
  },
}`,...l.parameters?.docs?.source}}},u.parameters={...u.parameters,docs:{...u.parameters?.docs,source:{originalSource:`{
  args: {
    variant: 'error',
    content: 'Unresolved',
  },
}`,...u.parameters?.docs?.source}}},d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{
  args: {
    content: '.button',
    monospace: true,
  },
}`,...d.parameters?.docs?.source}}}})))()}p();export{u as Error,c as Info,d as Monospace,i as Neutral,a as Primary,o as Secondary,s as Success,l as Warning,f as __namedExportsOrder,r as default};