import{n}from"./rolldown-runtime-Dxh6kD9_.js";import{F,G as e,J as r,K as i,Q as a,St as o,X as s,Z as c,ct as l,ft as u,it as d,ot as f,q as p,xt as m,yt as h}from"./iframe-CkQ8-6sr.js";import{n as g,t}from"./_plugin-vue_export-helper-QMStJ3T7.js";import{n as v,t as y}from"./UiHeading-C2EOwLN_.js";import{n as b,t as x}from"./UiLink-DPXJT2Pd.js";import{n as S,t as C}from"./UiText-BrNf6QWs.js";import{n as w,t as T}from"./UiCodeBlock-C90LhknH.js";var E,D,O,k,A;function j(){return(j=n((()=>{F(),v(),S(),E=[`aria-labelledby`],D={class:`ui-hero__content`},O={key:1,class:`ui-hero__actions`},k={key:0,class:`ui-hero__preview`},A=a({__name:`UiHero`,props:{title:{},description:{}},setup(n){let F=l();return(a,l)=>(d(),r(`section`,{class:m([`ui-hero`,{"ui-hero--with-preview":a.$slots.preview}]),"aria-labelledby":h(F)},[e(`div`,D,[c(y,{id:h(F),level:1,variant:`display`},{default:u(()=>[s(o(n.title),1)]),_:1},8,[`id`]),n.description||a.$slots.description?(d(),i(C,{key:0,variant:`lead`,tone:`secondary`},{default:u(()=>[f(a.$slots,`description`,{},()=>[s(o(n.description),1)],!0)]),_:3})):p(``,!0),a.$slots.actions?(d(),r(`div`,O,[f(a.$slots,`actions`,{},void 0,!0)])):p(``,!0)]),a.$slots.preview?(d(),r(`div`,k,[f(a.$slots,`preview`,{},void 0,!0)])):p(``,!0)],10,E))}})})))()}var M;function N(){return(N=n((()=>{j(),g(),M=t(A,[[`__scopeId`,`data-v-b31b1dd1`]])})))()}var P,_,I,L,R,z,B;function V(){return(V=n((()=>{w(),N(),b(),P={title:`Organisms/Hero`,component:M,parameters:{layout:`padded`,docs:{description:{component:`A responsive introductory section with a display heading, optional description, actions and a preview area.`}}},args:{title:`Understand your CSS.`,description:`Cross-framework CSS intelligence for developers. Trace declarations to their source, understand style relationships and investigate potential conflicts across your project.`,showActions:!1,showPreview:!1,customDescription:!1,previewSource:`.button {
  color: var(--deansu-color-primary);
}`},argTypes:{title:{control:`text`},description:{control:`text`},showActions:{control:`boolean`,description:`Provide example content through the actions slot.`,table:{category:`Story`}},showPreview:{control:`boolean`,description:`Provide example content through the preview slot.`,table:{category:`Story`}},customDescription:{control:`boolean`,description:`Replace the description property with the description slot.`,table:{category:`Story`}},previewSource:{control:`text`,description:`Source code displayed in the example preview.`,table:{category:`Story`}}},render:n=>({components:{UiCodeBlock:T,UiHero:M,UiLink:x},setup:()=>({args:n}),template:`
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
    `})},_={},I={args:{description:``}},L={args:{showActions:!0}},R={args:{showActions:!0,showPreview:!0}},z={args:{customDescription:!0}},B=[`Default`,`TitleOnly`,`WithActions`,`WithPreview`,`CustomDescription`],_.parameters={..._.parameters,docs:{..._.parameters?.docs,source:{originalSource:`{}`,..._.parameters?.docs?.source}}},I.parameters={...I.parameters,docs:{...I.parameters?.docs,source:{originalSource:`{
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
}`,...z.parameters?.docs?.source}}}})))()}V();export{z as CustomDescription,_ as Default,I as TitleOnly,L as WithActions,R as WithPreview,B as __namedExportsOrder,P as default};