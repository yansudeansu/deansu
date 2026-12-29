import{n}from"./rolldown-runtime-Dxh6kD9_.js";import{F as h,K as e,Ot as r,Q as i,Y as a,et as o,ft as s,ht as c,it as l,kt as u,lt as d,ot as f,yt as p}from"./iframe-CkQ8-6sr.js";import{n as m,t}from"./UiText-BrNf6QWs.js";import{n as g,t as _}from"./UiCollapsible-Djg_DtUK.js";var v;function y(){return(y=n((()=>{h(),g(),v=i({__name:`UiDetails`,props:{summary:{default:`Details`},name:{},open:{type:Boolean,default:!1}},emits:[`update:open`],setup(n){let h=d(n,`open`);return(r,i)=>(l(),e(_,o({open:p(h),"onUpdate:open":i[0]||=n=>c(h)?h.value=n:null,class:`ui-details`,summary:n.summary},n.name===void 0?{}:{name:n.name}),a({default:s(()=>[f(r.$slots,`default`)]),_:2},[r.$slots.summary?{name:`summary`,fn:s(()=>[f(r.$slots,`summary`)]),key:`0`}:void 0,r.$slots.meta?{name:`meta`,fn:s(()=>[f(r.$slots,`meta`)]),key:`1`}:void 0]),1040,[`open`,`summary`]))}})})))()}var b;function x(){return(x=n((()=>{y(),b=v})))()}var S,C,w,T,E,D,O;function k(){return(k=n((()=>{r(),x(),m(),u(),{expect:S}=__STORYBOOK_MODULE_TEST__,C={title:`Molecules/Details`,component:b,parameters:{docs:{description:{component:`An expandable section with a summary, optional metadata and supporting content. Uses native disclosure semantics and keyboard interaction.`}}},args:{label:`Project access`,meta:``,content:`Only project members can view draft changes.`,initiallyOpen:!1},argTypes:{label:{control:`text`},meta:{control:`text`},content:{control:`text`},initiallyOpen:{control:`boolean`}},render:n=>({components:{UiDetails:b,UiText:t},setup:()=>({args:n}),template:`
      <ui-details :open="args.initiallyOpen" :summary="args.label">

        <template v-if="args.meta" #meta>
          {{ args.meta }}
        </template>

        <ui-text tone="secondary">
          {{ args.content }}
        </ui-text>
      </ui-details>
    `})},w={},T={args:{meta:`3 members`,initiallyOpen:!0}},E={args:{label:`Permissions for collaborators outside the project workspace`,meta:`Read only`}},D={play:async({canvas:n,userEvent:h})=>{let e=n.getByText(`Project access`).closest(`summary`);if(!e)throw Error(`Missing disclosure summary.`);let r=n.getByText(`Only project members can view draft changes.`);await S(r).not.toBeVisible(),await h.click(e),await S(r).toBeVisible(),await h.click(e),await S(r).not.toBeVisible()}},O=[`Default`,`WithMetadata`,`LongLabel`,`PointerInteraction`],w.parameters={...w.parameters,docs:{...w.parameters?.docs,source:{originalSource:`{}`,...w.parameters?.docs?.source}}},T.parameters={...T.parameters,docs:{...T.parameters?.docs,source:{originalSource:`{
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