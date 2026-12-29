import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{n as t,t as n}from"./UiHeading-rMaZ0vjt.js";import{n as r,t as i}from"./UiText-MCr9McF_.js";var a,o,s,c,l,u,d,f,p,m,h;function g(){return(g=e((()=>{t(),r(),a={title:`Atoms/Text`,component:i,parameters:{layout:`centered`,docs:{description:{component:`A paragraph or inline text element providing consistent typography and semantic color tones.`}}},args:{content:`Discover relationships between styles across your project.`,as:`p`,variant:`body`,tone:`default`},argTypes:{content:{control:`text`,description:`Content of the default slot.`,table:{category:`Story`}},as:{control:`inline-radio`,options:[`p`,`span`]},variant:{control:`select`,options:[`body`,`lead`,`label`,`caption`,`code`,`inherit`]},tone:{control:`inline-radio`,options:[`default`,`secondary`,`muted`]}},render:e=>({components:{UiText:i},setup:()=>({args:e}),template:`
      <ui-text :as="args.as" :variant="args.variant" :tone="args.tone">
        {{ args.content }}
      </ui-text>
    `})},o={},s={args:{variant:`lead`,content:`Understand how styles connect across your project.`}},c={args:{variant:`label`,content:`Source document`}},l={args:{variant:`caption`,content:`Last analyzed just now.`}},u={args:{variant:`code`,content:`var(--deansu-color-primary)`}},d={args:{tone:`secondary`}},f={args:{tone:`muted`}},p={args:{as:`span`,content:`Inline text`}},m={args:{as:`span`,variant:`inherit`,content:`Inherited heading typography`},render:e=>({components:{UiHeading:n,UiText:i},setup:()=>({args:e}),template:`
      <ui-heading :level="2">
        <ui-text :as="args.as" :variant="args.variant" :tone="args.tone">
          {{ args.content }}
        </ui-text>
      </ui-heading>
    `})},h=[`Body`,`Lead`,`Label`,`Caption`,`Code`,`Secondary`,`Muted`,`Inline`,`Inherited`],o.parameters={...o.parameters,docs:{...o.parameters?.docs,source:{originalSource:`{}`,...o.parameters?.docs?.source}}},s.parameters={...s.parameters,docs:{...s.parameters?.docs,source:{originalSource:`{
  args: {
    variant: 'lead',
    content: 'Understand how styles connect across your project.',
  },
}`,...s.parameters?.docs?.source}}},c.parameters={...c.parameters,docs:{...c.parameters?.docs,source:{originalSource:`{
  args: {
    variant: 'label',
    content: 'Source document',
  },
}`,...c.parameters?.docs?.source}}},l.parameters={...l.parameters,docs:{...l.parameters?.docs,source:{originalSource:`{
  args: {
    variant: 'caption',
    content: 'Last analyzed just now.',
  },
}`,...l.parameters?.docs?.source}}},u.parameters={...u.parameters,docs:{...u.parameters?.docs,source:{originalSource:`{
  args: {
    variant: 'code',
    content: 'var(--deansu-color-primary)',
  },
}`,...u.parameters?.docs?.source}}},d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{
  args: {
    tone: 'secondary',
  },
}`,...d.parameters?.docs?.source}}},f.parameters={...f.parameters,docs:{...f.parameters?.docs,source:{originalSource:`{
  args: {
    tone: 'muted',
  },
}`,...f.parameters?.docs?.source}}},p.parameters={...p.parameters,docs:{...p.parameters?.docs,source:{originalSource:`{
  args: {
    as: 'span',
    content: 'Inline text',
  },
}`,...p.parameters?.docs?.source}}},m.parameters={...m.parameters,docs:{...m.parameters?.docs,source:{originalSource:`{
  args: {
    as: 'span',
    variant: 'inherit',
    content: 'Inherited heading typography',
  },
  render: (args) => ({
    components: { UiHeading, UiText },
    setup: () => ({ args }),
    template: \`
      <ui-heading :level="2">
        <ui-text :as="args.as" :variant="args.variant" :tone="args.tone">
          {{ args.content }}
        </ui-text>
      </ui-heading>
    \`,
  }),
}`,...m.parameters?.docs?.source}}}})))()}g();export{o as Body,l as Caption,u as Code,m as Inherited,p as Inline,c as Label,s as Lead,f as Muted,d as Secondary,h as __namedExportsOrder,a as default};