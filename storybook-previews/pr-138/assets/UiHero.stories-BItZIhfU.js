import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{Ct as t,F as n,G as r,J as i,K as a,Q as o,Tt as s,X as c,Z as l,at as u,mt as d,q as f,st as p,ut as m,xt as h}from"./iframe-B4t-Affk.js";import{n as g,t as _}from"./_plugin-vue_export-helper-BeaddzQ0.js";import{n as v,t as y}from"./UiHeading-CAnJ06XX.js";import{n as b,t as x}from"./UiLink-BnmN58NA.js";import{n as S,t as C}from"./UiText-zCC_ZHQx.js";import{n as w,t as T}from"./UiCodeBlock-C8oFiwUh.js";var E,D,O,k,A;function j(){return(j=e((()=>{n(),v(),S(),E=[`aria-labelledby`],D={class:`ui-hero__content`},O={key:1,class:`ui-hero__actions`},k={key:0,class:`ui-hero__preview`},A=o({__name:`UiHero`,props:{title:{},description:{}},setup(e){let n=m();return(o,m)=>(u(),i(`section`,{class:t([`ui-hero`,{"ui-hero--with-preview":o.$slots.preview}]),"aria-labelledby":h(n)},[r(`div`,D,[l(y,{id:h(n),level:1,variant:`display`},{default:d(()=>[c(s(e.title),1)]),_:1},8,[`id`]),e.description||o.$slots.description?(u(),a(C,{key:0,variant:`lead`,tone:`secondary`},{default:d(()=>[p(o.$slots,`description`,{},()=>[c(s(e.description),1)],!0)]),_:3})):f(``,!0),o.$slots.actions?(u(),i(`div`,O,[p(o.$slots,`actions`,{},void 0,!0)])):f(``,!0)]),o.$slots.preview?(u(),i(`div`,k,[p(o.$slots,`preview`,{},void 0,!0)])):f(``,!0)],10,E))}})})))()}var M;function N(){return(N=e((()=>{j(),g(),M=_(A,[[`__scopeId`,`data-v-b31b1dd1`]])})))()}var P,F,I,L,R,z,B;function V(){return(V=e((()=>{w(),N(),b(),P={title:`Organisms/Hero`,component:M,parameters:{layout:`padded`,docs:{description:{component:`A responsive introductory section with a display heading, optional description, actions and a preview area.`}}},args:{title:`Understand your CSS.`,description:`Cross-framework CSS intelligence for developers. Trace declarations to their source, understand style relationships and investigate potential conflicts across your project.`,showActions:!1,showPreview:!1,customDescription:!1,previewSource:`.button {
  color: var(--deansu-color-primary);
}`},argTypes:{title:{control:`text`},description:{control:`text`},showActions:{control:`boolean`,description:`Provide example content through the actions slot.`,table:{category:`Story`}},showPreview:{control:`boolean`,description:`Provide example content through the preview slot.`,table:{category:`Story`}},customDescription:{control:`boolean`,description:`Replace the description property with the description slot.`,table:{category:`Story`}},previewSource:{control:`text`,description:`Source code displayed in the example preview.`,table:{category:`Story`}}},render:e=>({components:{UiCodeBlock:T,UiHero:M,UiLink:x},setup:()=>({args:e}),template:`
      <ui-hero :title="args.title" :description="args.description">
        <template v-if="args.customDescription" #description>
          Explore <strong>style relationships</strong> across your project.
        </template>

        <template v-if="args.showActions" #actions>
          <ui-link
            href="https://github.com/yansudeansu/deansu"
            variant="primary"
            target="_blank"
            rel="noopener noreferrer"
          >
            View on GitHub
          </ui-link>
        </template>

        <template v-if="args.showPreview" #preview>
          <ui-code-block :source="args.previewSource" filename="button.css" />
        </template>
      </ui-hero>
    `})},F={},I={args:{description:``}},L={args:{showActions:!0}},R={args:{showActions:!0,showPreview:!0}},z={args:{customDescription:!0}},B=[`Default`,`TitleOnly`,`WithActions`,`WithPreview`,`CustomDescription`],F.parameters={...F.parameters,docs:{...F.parameters?.docs,source:{originalSource:`{}`,...F.parameters?.docs?.source}}},I.parameters={...I.parameters,docs:{...I.parameters?.docs,source:{originalSource:`{
  args: {
    description: '',
  },
}`,...I.parameters?.docs?.source}}},L.parameters={...L.parameters,docs:{...L.parameters?.docs,source:{originalSource:`{
  args: {
    showActions: true,
  },
}`,...L.parameters?.docs?.source}}},R.parameters={...R.parameters,docs:{...R.parameters?.docs,source:{originalSource:`{
  args: {
    showActions: true,
    showPreview: true,
  },
}`,...R.parameters?.docs?.source}}},z.parameters={...z.parameters,docs:{...z.parameters?.docs,source:{originalSource:`{
  args: {
    customDescription: true,
  },
}`,...z.parameters?.docs?.source}}}})))()}V();export{z as CustomDescription,F as Default,I as TitleOnly,L as WithActions,R as WithPreview,B as __namedExportsOrder,P as default};