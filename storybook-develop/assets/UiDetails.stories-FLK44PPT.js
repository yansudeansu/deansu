import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{F as t,K as n,Ot as r,Q as i,Y as a,et as o,ft as s,ht as c,it as l,kt as u,lt as d,ot as f,yt as p}from"./iframe-BXsZcH7b.js";import{n as m,t as h}from"./UiText-BTpbhvZE.js";import{n as g,t as _}from"./UiCollapsible-BCNP7iQz.js";var v;function y(){return(y=e((()=>{t(),g(),v=i({__name:`UiDetails`,props:{summary:{default:`Details`},name:{},open:{type:Boolean,default:!1}},emits:[`update:open`],setup(e){let t=d(e,`open`);return(r,i)=>(l(),n(_,o({open:p(t),"onUpdate:open":i[0]||=e=>c(t)?t.value=e:null,class:`ui-details`,summary:e.summary},e.name===void 0?{}:{name:e.name}),a({default:s(()=>[f(r.$slots,`default`)]),_:2},[r.$slots.summary?{name:`summary`,fn:s(()=>[f(r.$slots,`summary`)]),key:`0`}:void 0,r.$slots.meta?{name:`meta`,fn:s(()=>[f(r.$slots,`meta`)]),key:`1`}:void 0]),1040,[`open`,`summary`]))}})})))()}var b;function x(){return(x=e((()=>{y(),b=v})))()}var S,C,w,T,E,D,O;function k(){return(k=e((()=>{r(),x(),m(),u(),{expect:S}=__STORYBOOK_MODULE_TEST__,C={title:`Molecules/Details`,component:b,parameters:{docs:{description:{component:`An expandable section with a summary, optional metadata and supporting content. Uses native disclosure semantics and keyboard interaction.`}}},args:{label:`Project access`,meta:``,content:`Only project members can view draft changes.`,initiallyOpen:!1},argTypes:{label:{control:`text`},meta:{control:`text`},content:{control:`text`},initiallyOpen:{control:`boolean`}},render:e=>({components:{UiDetails:b,UiText:h},setup:()=>({args:e}),template:`
      <ui-details :open="args.initiallyOpen" :summary="args.label">

        <template v-if="args.meta" #meta>
          {{ args.meta }}
        </template>

        <ui-text tone="secondary">
          {{ args.content }}
        </ui-text>
      </ui-details>
    `})},w={},T={args:{meta:`3 members`,initiallyOpen:!0}},E={args:{label:`Permissions for collaborators outside the project workspace`,meta:`Read only`}},D={play:async({canvas:e,userEvent:t})=>{let n=e.getByText(`Project access`).closest(`summary`);if(!n)throw Error(`Missing disclosure summary.`);let r=e.getByText(`Only project members can view draft changes.`);await S(r).not.toBeVisible(),await t.click(n),await S(r).toBeVisible(),await t.click(n),await S(r).not.toBeVisible()}},O=[`Default`,`WithMetadata`,`LongLabel`,`PointerInteraction`],w.parameters={...w.parameters,docs:{...w.parameters?.docs,source:{originalSource:`{}`,...w.parameters?.docs?.source}}},T.parameters={...T.parameters,docs:{...T.parameters?.docs,source:{originalSource:`{
  args: {
    meta: '3 members',
    initiallyOpen: true,
  },
}`,...T.parameters?.docs?.source}}},E.parameters={...E.parameters,docs:{...E.parameters?.docs,source:{originalSource:`{
  args: {
    label: 'Permissions for collaborators outside the project workspace',
    meta: 'Read only',
  },
}`,...E.parameters?.docs?.source}}},D.parameters={...D.parameters,docs:{...D.parameters?.docs,source:{originalSource:`{
  play: async ({ canvas, userEvent }) => {
    const summary = canvas.getByText('Project access').closest('summary')

    if (!summary) {
      throw new Error('Missing disclosure summary.')
    }

    const content = canvas.getByText('Only project members can view draft changes.')

    await expect(content).not.toBeVisible()

    await userEvent.click(summary)

    await expect(content).toBeVisible()

    await userEvent.click(summary)

    await expect(content).not.toBeVisible()
  },
}`,...D.parameters?.docs?.source}}}})))()}k();export{w as Default,E as LongLabel,D as PointerInteraction,T as WithMetadata,O as __namedExportsOrder,C as default};