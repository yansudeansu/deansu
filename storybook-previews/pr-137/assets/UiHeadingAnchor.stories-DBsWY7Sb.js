import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{F as t,K as n,Mt as r,Q as i,Z as a,at as o,jt as s,mt as c,q as l,st as u}from"./iframe-B4t-Affk.js";import{n as d,t as f}from"./_plugin-vue_export-helper-BeaddzQ0.js";import{n as p,t as m}from"./UiHeading-CAnJ06XX.js";import{n as h,t as g}from"./UiIcon-DrSEIQBh.js";import{n as _,t as v}from"./UiLink-BnmN58NA.js";import{n as y,t as b}from"./UiText-zCC_ZHQx.js";var x;function S(){return(S=e((()=>{t(),p(),h(),_(),x=i({__name:`UiHeadingAnchor`,props:{id:{},href:{},label:{},iconOnly:{type:Boolean},level:{},variant:{default:`default`}},emits:[`click`],setup(e,{emit:t}){let r=t;return(t,i)=>(o(),n(m,{id:e.id,level:e.level,variant:e.variant,class:`ui-heading-anchor`,tabindex:`-1`},{default:c(()=>[e.iconOnly?u(t.$slots,`default`,{},void 0,!0,0):l(``,!0),a(v,{href:e.href,"aria-label":e.iconOnly?e.label:void 0,class:`ui-heading-anchor__link`,onClick:i[0]||=e=>r(`click`,e)},{default:c(()=>[e.iconOnly?l(``,!0):u(t.$slots,`default`,{},void 0,!0,0),a(g,{name:`link`,size:`sm`,class:`ui-heading-anchor__icon`})]),_:3},8,[`href`,`aria-label`])]),_:3},8,[`id`,`level`,`variant`]))}})})))()}var C;function w(){return(w=e((()=>{S(),d(),C=f(x,[[`__scopeId`,`data-v-de8a9526`]])})))()}var T,E,D,O,k,A,j,M,N;function P(){return(P=e((()=>{s(),w(),_(),y(),r(),{expect:T}=__STORYBOOK_MODULE_TEST__,E={title:`Molecules/HeadingAnchor`,component:C,parameters:{docs:{description:{component:`A semantic heading whose text and icon form a single accessible permalink. Uses native anchor navigation and supports consumer-managed routing through its click event.`}}},args:{content:`Source mapping`,level:2,variant:`default`,id:`source-mapping`,href:`#source-mapping`,label:`Link to Source mapping`},argTypes:{content:{control:`text`},level:{control:`inline-radio`,options:[1,2,3,4,5,6]},variant:{control:`inline-radio`,options:[`default`,`display`]},id:{control:`text`},href:{control:`text`},label:{control:`text`}},render:e=>({components:{UiHeadingAnchor:C},setup:()=>({args:e}),template:`
      <ui-heading-anchor
        :level="args.level"
        :variant="args.variant"
        :id="args.id"
        :href="args.href"
        :label="args.label"
      >
        {{ args.content }}
      </ui-heading-anchor>
    `})},D={},O={args:{level:3,content:`Mapping class references`,id:`mapping-class-references`,href:`#mapping-class-references`,label:`Link to Mapping class references`}},k={args:{content:`Resolving external stylesheet resources across multiple component styling contexts`,id:`external-stylesheet-resources`,href:`#external-stylesheet-resources`,label:`Link to external stylesheet resources`},parameters:{viewport:{defaultViewport:`mobile1`}}},A={render:e=>({components:{UiHeadingAnchor:C,UiText:b},setup:()=>({args:e}),template:`
      <ui-heading-anchor
        :level="args.level"
        :id="args.id"
        :href="args.href"
        :label="args.label"
      >
        <ui-text as="code" variant="code">{{ args.content }}</ui-text>
      </ui-heading-anchor>
    `}),args:{content:`createProjectAnalyzer`,id:`createprojectanalyzer`,href:`#createprojectanalyzer`,label:`Link to createProjectAnalyzer`}},j={play:async({canvas:e})=>{let t=e.getByRole(`heading`,{level:2}),n=e.getByRole(`link`,{name:/^Source mapping$/});await T(t).toHaveAttribute(`id`,`source-mapping`),await T(n).toHaveAttribute(`href`,`#source-mapping`),await T(n).toBeVisible(),n.focus(),await T(n).toHaveFocus()}},M={args:{iconOnly:!0,content:`API reference`,id:`api-reference`,href:`#api-reference`,label:`Link to API reference`},render:e=>({components:{UiHeadingAnchor:C,UiLink:v},setup:()=>({args:e}),template:`
      <ui-heading-anchor
        :level="args.level"
        :id="args.id"
        :href="args.href"
        :label="args.label"
        :icon-only="args.iconOnly"
      >
        <ui-link href="/docs/packages/core">{{ args.content }}</ui-link>
      </ui-heading-anchor>
    `}),play:async({canvas:e})=>{let t=e.getByRole(`heading`,{level:2}),n=e.getByRole(`link`,{name:/^API reference$/}),r=e.getByRole(`link`,{name:`Link to API reference`});await T(n).toHaveAttribute(`href`,`/docs/packages/core`),await T(r).toHaveAttribute(`href`,`#api-reference`),await T(t.querySelectorAll(`a`)).toHaveLength(2),await T(t.querySelector(`a a`)).toBeNull()}},N=[`Default`,`Subsection`,`LongHeading`,`FormattedContent`,`AccessiblePermalink`,`IconOnly`],D.parameters={...D.parameters,docs:{...D.parameters?.docs,source:{originalSource:`{}`,...D.parameters?.docs?.source}}},O.parameters={...O.parameters,docs:{...O.parameters?.docs,source:{originalSource:`{
  args: {
    level: 3,
    content: 'Mapping class references',
    id: 'mapping-class-references',
    href: '#mapping-class-references',
    label: 'Link to Mapping class references',
  },
}`,...O.parameters?.docs?.source}}},k.parameters={...k.parameters,docs:{...k.parameters?.docs,source:{originalSource:`{
  args: {
    content: 'Resolving external stylesheet resources across multiple component styling contexts',
    id: 'external-stylesheet-resources',
    href: '#external-stylesheet-resources',
    label: 'Link to external stylesheet resources',
  },
  parameters: {
    viewport: {
      defaultViewport: 'mobile1',
    },
  },
}`,...k.parameters?.docs?.source}}},A.parameters={...A.parameters,docs:{...A.parameters?.docs,source:{originalSource:`{
  render: (args) => ({
    components: { UiHeadingAnchor, UiText },
    setup: () => ({ args }),
    template: \`
      <ui-heading-anchor
        :level="args.level"
        :id="args.id"
        :href="args.href"
        :label="args.label"
      >
        <ui-text as="code" variant="code">{{ args.content }}</ui-text>
      </ui-heading-anchor>
    \`,
  }),
  args: {
    content: 'createProjectAnalyzer',
    id: 'createprojectanalyzer',
    href: '#createprojectanalyzer',
    label: 'Link to createProjectAnalyzer',
  },
}`,...A.parameters?.docs?.source}}},j.parameters={...j.parameters,docs:{...j.parameters?.docs,source:{originalSource:`{
  play: async ({ canvas }) => {
    const heading = canvas.getByRole('heading', { level: 2 })
    const link = canvas.getByRole('link', { name: /^Source mapping$/ })

    await expect(heading).toHaveAttribute('id', 'source-mapping')
    await expect(link).toHaveAttribute('href', '#source-mapping')
    await expect(link).toBeVisible()

    link.focus()

    await expect(link).toHaveFocus()
  },
}`,...j.parameters?.docs?.source}}},M.parameters={...M.parameters,docs:{...M.parameters?.docs,source:{originalSource:`{
  args: {
    iconOnly: true,
    content: 'API reference',
    id: 'api-reference',
    href: '#api-reference',
    label: 'Link to API reference',
  },
  render: (args) => ({
    components: { UiHeadingAnchor, UiLink },
    setup: () => ({ args }),
    template: \`
      <ui-heading-anchor
        :level="args.level"
        :id="args.id"
        :href="args.href"
        :label="args.label"
        :icon-only="args.iconOnly"
      >
        <ui-link href="/docs/packages/core">{{ args.content }}</ui-link>
      </ui-heading-anchor>
    \`,
  }),
  play: async ({ canvas }) => {
    const heading = canvas.getByRole('heading', { level: 2 })
    const authoredLink = canvas.getByRole('link', { name: /^API reference$/ })
    const permalink = canvas.getByRole('link', { name: 'Link to API reference' })

    await expect(authoredLink).toHaveAttribute('href', '/docs/packages/core')
    await expect(permalink).toHaveAttribute('href', '#api-reference')
    await expect(heading.querySelectorAll('a')).toHaveLength(2)
    await expect(heading.querySelector('a a')).toBeNull()
  },
}`,...M.parameters?.docs?.source}}}})))()}P();export{j as AccessiblePermalink,D as Default,A as FormattedContent,M as IconOnly,k as LongHeading,O as Subsection,N as __namedExportsOrder,E as default};