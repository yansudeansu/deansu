import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{n as t,t as n}from"./UiHeading-Bohx4W0h.js";var r,i,a,o,s,c,l,u,d;function f(){return(f=e((()=>{t(),r={title:`Atoms/Heading`,component:n,parameters:{layout:`centered`,docs:{description:{component:`A semantic heading with six levels and a responsive display variant. Choose the level according to document hierarchy.`}}},args:{content:`Understand your CSS.`,level:1,variant:`default`},argTypes:{content:{control:`text`,description:`Content of the default slot.`,table:{category:`Story`}},level:{control:`inline-radio`,options:[1,2,3,4,5,6]},variant:{control:`inline-radio`,options:[`default`,`display`]}},render:e=>({components:{UiHeading:n},setup:()=>({args:e}),template:`
      <ui-heading :level="args.level" :variant="args.variant">
        {{ args.content }}
      </ui-heading>
    `})},i={args:{level:1}},a={args:{level:2}},o={args:{level:3}},s={args:{level:4}},c={args:{level:5}},l={args:{level:6}},u={args:{level:1,variant:`display`}},d=[`Heading1`,`Heading2`,`Heading3`,`Heading4`,`Heading5`,`Heading6`,`Display`],i.parameters={...i.parameters,docs:{...i.parameters?.docs,source:{originalSource:`{
  args: {
    level: 1,
  },
}`,...i.parameters?.docs?.source}}},a.parameters={...a.parameters,docs:{...a.parameters?.docs,source:{originalSource:`{
  args: {
    level: 2,
  },
}`,...a.parameters?.docs?.source}}},o.parameters={...o.parameters,docs:{...o.parameters?.docs,source:{originalSource:`{
  args: {
    level: 3,
  },
}`,...o.parameters?.docs?.source}}},s.parameters={...s.parameters,docs:{...s.parameters?.docs,source:{originalSource:`{
  args: {
    level: 4,
  },
}`,...s.parameters?.docs?.source}}},c.parameters={...c.parameters,docs:{...c.parameters?.docs,source:{originalSource:`{
  args: {
    level: 5,
  },
}`,...c.parameters?.docs?.source}}},l.parameters={...l.parameters,docs:{...l.parameters?.docs,source:{originalSource:`{
  args: {
    level: 6,
  },
}`,...l.parameters?.docs?.source}}},u.parameters={...u.parameters,docs:{...u.parameters?.docs,source:{originalSource:`{
  args: {
    level: 1,
    variant: 'display',
  },
}`,...u.parameters?.docs?.source}}}})))()}f();export{u as Display,i as Heading1,a as Heading2,o as Heading3,s as Heading4,c as Heading5,l as Heading6,d as __namedExportsOrder,r as default};