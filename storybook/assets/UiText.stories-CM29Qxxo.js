import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{n as t,t as n}from"./UiText-CtY43koe.js";var r,i,a,o,s,c,l,u,d,f;function p(){return(p=e((()=>{t(),r={title:`Atoms/Text`,component:n,parameters:{layout:`centered`,docs:{description:{component:`A paragraph or inline text element providing consistent typography and semantic color tones.`}}},args:{content:`Discover relationships between styles across your project.`,as:`p`,variant:`body`,tone:`default`},argTypes:{content:{control:`text`,description:`Content of the default slot.`,table:{category:`Story`}},as:{control:`inline-radio`,options:[`p`,`span`]},variant:{control:`select`,options:[`body`,`lead`,`label`,`caption`,`code`]},tone:{control:`inline-radio`,options:[`default`,`secondary`,`muted`]}},render:e=>({components:{UiText:n},setup:()=>({args:e}),template:`
      <ui-text :as="args.as" :variant="args.variant" :tone="args.tone">
        {{ args.content }}
      </ui-text>
    `})},i={},a={args:{variant:`lead`,content:`Understand how styles connect across your project.`}},o={args:{variant:`label`,content:`Source document`}},s={args:{variant:`caption`,content:`Last analyzed just now.`}},c={args:{variant:`code`,content:`var(--deansu-color-primary)`}},l={args:{tone:`secondary`}},u={args:{tone:`muted`}},d={args:{as:`span`,content:`Inline text`}},f=[`Body`,`Lead`,`Label`,`Caption`,`Code`,`Secondary`,`Muted`,`Inline`],i.parameters={...i.parameters,docs:{...i.parameters?.docs,source:{originalSource:`{}`,...i.parameters?.docs?.source}}},a.parameters={...a.parameters,docs:{...a.parameters?.docs,source:{originalSource:`{
  args: {
    variant: 'lead',
    content: 'Understand how styles connect across your project.',
  },
}`,...a.parameters?.docs?.source}}},o.parameters={...o.parameters,docs:{...o.parameters?.docs,source:{originalSource:`{
  args: {
    variant: 'label',
    content: 'Source document',
  },
}`,...o.parameters?.docs?.source}}},s.parameters={...s.parameters,docs:{...s.parameters?.docs,source:{originalSource:`{
  args: {
    variant: 'caption',
    content: 'Last analyzed just now.',
  },
}`,...s.parameters?.docs?.source}}},c.parameters={...c.parameters,docs:{...c.parameters?.docs,source:{originalSource:`{
  args: {
    variant: 'code',
    content: 'var(--deansu-color-primary)',
  },
}`,...c.parameters?.docs?.source}}},l.parameters={...l.parameters,docs:{...l.parameters?.docs,source:{originalSource:`{
  args: {
    tone: 'secondary',
  },
}`,...l.parameters?.docs?.source}}},u.parameters={...u.parameters,docs:{...u.parameters?.docs,source:{originalSource:`{
  args: {
    tone: 'muted',
  },
}`,...u.parameters?.docs?.source}}},d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{
  args: {
    as: 'span',
    content: 'Inline text',
  },
}`,...d.parameters?.docs?.source}}}})))()}p();export{i as Body,s as Caption,c as Code,d as Inline,o as Label,a as Lead,u as Muted,l as Secondary,f as __namedExportsOrder,r as default};