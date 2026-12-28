import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{Et as t,F as n,G as r,J as i,K as a,Tt as o,X as s,Y as c,Z as l,at as u,ct as d,dt as f,gt as p,q as m,rt as h,yt as g}from"./iframe-DVVNLmPN.js";import{n as _,t as v}from"./_plugin-vue_export-helper-BeaddzQ0.js";import{n as y,t as b}from"./UiText-CtY43koe.js";var x,S,C,w;function T(){return(T=e((()=>{n(),y(),x=[`name`,`open`],S={class:`ui-details__summary`},C={class:`ui-details__body`},w=l({__name:`UiDetails`,props:{summary:{default:`Details`},name:{},open:{type:Boolean,default:!1}},emits:[`update:open`],setup(e){let t=d(e,`open`);function n(e){let n=e.currentTarget;n instanceof HTMLDetailsElement&&t.value!==n.open&&(t.value=n.open)}return(o,l)=>(h(),i(`details`,{class:`ui-details`,name:e.name,open:p(t),onToggle:n},[r(`summary`,S,[s(b,{as:`span`,variant:`label`,class:`ui-details__label`},{default:f(()=>[u(o.$slots,`summary`,{},()=>[c(g(e.summary),1)],!0)]),_:3}),o.$slots.meta?(h(),a(b,{key:0,as:`span`,variant:`caption`,tone:`secondary`,class:`ui-details__meta`},{default:f(()=>[u(o.$slots,`meta`,{},void 0,!0)]),_:3})):m(``,!0)]),r(`div`,C,[u(o.$slots,`default`,{},void 0,!0)])],40,x))}})})))()}var E;function D(){return(D=e((()=>{T(),_(),E=v(w,[[`__scopeId`,`data-v-d21ccc85`]])})))()}var O,k,A,j,M,N,P;function F(){return(F=e((()=>{o(),D(),y(),t(),{expect:O}=__STORYBOOK_MODULE_TEST__,k={title:`Molecules/Details`,component:E,parameters:{docs:{description:{component:`An expandable section with a summary, optional metadata and supporting content. Uses native disclosure semantics and keyboard interaction.`}}},args:{label:`Project access`,meta:``,content:`Only project members can view draft changes.`,initiallyOpen:!1},argTypes:{label:{control:`text`},meta:{control:`text`},content:{control:`text`},initiallyOpen:{control:`boolean`}},render:e=>({components:{UiDetails:E,UiText:b},setup:()=>({args:e}),template:`
      <ui-details :open="args.initiallyOpen" :summary="args.label">

        <template v-if="args.meta" #meta>
          {{ args.meta }}
        </template>

        <ui-text tone="secondary">
          {{ args.content }}
        </ui-text>
      </ui-details>
    `})},A={},j={args:{meta:`3 members`,initiallyOpen:!0}},M={args:{label:`Permissions for collaborators outside the project workspace`,meta:`Read only`}},N={play:async({canvas:e,userEvent:t})=>{let n=e.getByText(`Project access`).closest(`summary`);if(!n)throw Error(`Missing disclosure summary.`);let r=e.getByText(`Only project members can view draft changes.`);await O(r).not.toBeVisible(),await t.click(n),await O(r).toBeVisible(),await t.click(n),await O(r).not.toBeVisible()}},P=[`Default`,`WithMetadata`,`LongLabel`,`PointerInteraction`],A.parameters={...A.parameters,docs:{...A.parameters?.docs,source:{originalSource:`{}`,...A.parameters?.docs?.source}}},j.parameters={...j.parameters,docs:{...j.parameters?.docs,source:{originalSource:`{
  args: {
    meta: '3 members',
    initiallyOpen: true,
  },
}`,...j.parameters?.docs?.source}}},M.parameters={...M.parameters,docs:{...M.parameters?.docs,source:{originalSource:`{
  args: {
    label: 'Permissions for collaborators outside the project workspace',
    meta: 'Read only',
  },
}`,...M.parameters?.docs?.source}}},N.parameters={...N.parameters,docs:{...N.parameters?.docs,source:{originalSource:`{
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
}`,...N.parameters?.docs?.source}}}})))()}F();export{A as Default,M as LongLabel,N as PointerInteraction,j as WithMetadata,P as __namedExportsOrder,k as default};