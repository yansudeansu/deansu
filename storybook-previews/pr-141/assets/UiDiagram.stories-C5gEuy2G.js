import{n}from"./rolldown-runtime-Dxh6kD9_.js";import{F,G,J as r,K,Mt as a,Q as o,Tt as s,W,X as l,Z as u,at as d,jt as f,mt as p,pt as m,st as h,yt as g}from"./iframe-CQbUwMV_.js";import{n as _,t}from"./_plugin-vue_export-helper-QMStJ3T7.js";import{n as y,t as b}from"./UiText-CQLhvzeW.js";import{n as x,t as S}from"./UiCodeBlock-CCtHaG3e.js";import{n as C,t as w}from"./UiDetails-CuO6XSA8.js";var T,E,D,O,k,A;function j(){return(j=n((()=>{F(),y(),C(),T=[`aria-busy`],E={key:0,class:`ui-diagram__viewport`},D=[`src`,`alt`],O={key:1,class:`ui-diagram__message`,role:`status`},k={key:3,class:`ui-diagram__fallback`},A=o({__name:`UiDiagram`,props:{status:{},src:{},alt:{}},setup(n){let F=n,a=g(!1);m([()=>F.src,()=>F.status],()=>{a.value=!1});let o=W(()=>F.status===`ready`&&!!F.src&&!a.value);return(F,W)=>(d(),r(`div`,{class:`ui-diagram`,"aria-busy":n.status===`loading`},[o.value?(d(),r(`div`,E,[G(`img`,{class:`ui-diagram__image`,src:n.src,alt:n.alt,onError:W[0]||=n=>a.value=!0},null,40,D)])):(d(),r(`div`,O,[u(b,{tone:`secondary`},{default:p(()=>[l(s(n.status===`loading`?`Loading diagram…`:`Diagram unavailable.`),1)]),_:1})])),o.value?(d(),K(w,{key:2,class:`ui-diagram__details`,summary:`Diagram source`},{default:p(()=>[h(F.$slots,`source`,{},void 0,!0)]),_:3})):(d(),r(`div`,k,[h(F.$slots,`source`,{},void 0,!0)]))],8,T))}})})))()}var M;function N(){return(N=n((()=>{j(),_(),M=t(A,[[`__scopeId`,`data-v-010336fa`]])})))()}function P(n){let F=`<svg xmlns="http://www.w3.org/2000/svg" width="${n}" height="120" viewBox="0 0 480 120">
    <g fill="#e2e8f0" stroke="#64748b">
      <rect x="10" y="35" width="130" height="50" rx="8"/>
      <rect x="175" y="35" width="130" height="50" rx="8"/>
      <rect x="340" y="35" width="130" height="50" rx="8"/>
    </g>
    <g fill="none" stroke="#64748b" stroke-width="2">
      <path d="M140 60H175 M168 54L175 60L168 66"/>
      <path d="M305 60H340 M333 54L340 60L333 66"/>
    </g>
    <g fill="#1e293b" font-family="sans-serif" font-size="14" text-anchor="middle">
      <text x="75" y="65">Source</text>
      <text x="240" y="65">Analysis</text>
      <text x="405" y="65">Findings</text>
    </g>
  </svg>`;return`data:image/svg+xml,${encodeURIComponent(F)}`}var v,I,L,R,z,B,V,H,U,c,e;function i(){return(i=n((()=>{f(),x(),N(),a(),{expect:v}=__STORYBOOK_MODULE_TEST__,I=`flowchart LR
  A[Source] --> B[Analysis]
  B --> C[Findings]`,L={title:`Molecules/Diagram`,component:M,parameters:{layout:`padded`,docs:{description:{component:`Displays a rendered diagram with accessible alternative text and expandable source. Rendering is supplied by the consumer.`}}},args:{status:`ready`,src:P(480),alt:`Source flows through analysis to findings.`},render:n=>({components:{UiDiagram:M,UiCodeBlock:S},setup:()=>({args:n,source:I}),template:`
      <ui-diagram v-bind="args">
        <template #source>
          <ui-code-block :source="source" embedded />
        </template>
      </ui-diagram>
    `})},R={play:async({canvas:n,userEvent:F})=>{await v(n.getByRole(`img`,{name:`Source flows through analysis to findings.`})).toBeVisible();let G=n.getByText(`Diagram source`),r=n.getByText(I,{normalizer:n=>n.trim()});await v(r).not.toBeVisible(),await F.click(G),await v(r).toBeVisible()}},z={args:{status:`loading`}},B={args:{status:`unavailable`}},V={args:{src:P(1600)}},H=`flowchart TD
  A[Source] --> B[Analysis]
  B --> C[Findings]`,U=`<svg xmlns="http://www.w3.org/2000/svg" width="180" height="280" viewBox="0 0 180 280">
  <g fill="#e2e8f0" stroke="#64748b">
    <rect x="15" y="10" width="150" height="60" rx="8"/>
    <rect x="15" y="110" width="150" height="60" rx="8"/>
    <rect x="15" y="210" width="150" height="60" rx="8"/>
  </g>
  <g fill="none" stroke="#64748b" stroke-width="2">
    <path d="M90 70V110 M84 102L90 110L96 102"/>
    <path d="M90 170V210 M84 202L90 210L96 202"/>
  </g>
  <g fill="#1e293b" font-family="sans-serif" font-size="14" text-anchor="middle">
    <text x="90" y="45">Source</text>
    <text x="90" y="145">Analysis</text>
    <text x="90" y="245">Findings</text>
  </g>
</svg>`,c={args:{src:`data:image/svg+xml,${encodeURIComponent(U)}`},render:n=>({components:{UiDiagram:M,UiCodeBlock:S},setup:()=>({args:n,source:H}),template:`
      <ui-diagram v-bind="args">
        <template #source>
          <ui-code-block :source="source" embedded />
        </template>
      </ui-diagram>
    `})},e=[`Default`,`Loading`,`Unavailable`,`Wide`,`Vertical`],R.parameters={...R.parameters,docs:{...R.parameters?.docs,source:{originalSource:`{
  play: async ({ canvas, userEvent }) => {
    await expect(
      canvas.getByRole('img', {
        name: 'Source flows through analysis to findings.',
      }),
    ).toBeVisible()

    const summary = canvas.getByText('Diagram source')
    const code = canvas.getByText(source, {
      normalizer: (value) => value.trim(),
    })

    await expect(code).not.toBeVisible()
    await userEvent.click(summary)
    await expect(code).toBeVisible()
  },
}`,...R.parameters?.docs?.source}}},z.parameters={...z.parameters,docs:{...z.parameters?.docs,source:{originalSource:`{
  args: {
    status: 'loading',
  },
}`,...z.parameters?.docs?.source}}},B.parameters={...B.parameters,docs:{...B.parameters?.docs,source:{originalSource:`{
  args: {
    status: 'unavailable',
  },
}`,...B.parameters?.docs?.source}}},V.parameters={...V.parameters,docs:{...V.parameters?.docs,source:{originalSource:`{
  args: {
    src: diagramImage(1600),
  },
}`,...V.parameters?.docs?.source}}},c.parameters={...c.parameters,docs:{...c.parameters?.docs,source:{originalSource:`{
  args: {
    src: \`data:image/svg+xml,\${encodeURIComponent(verticalSvg)}\`,
  },
  render: (args) => ({
    components: { UiDiagram, UiCodeBlock },
    setup: () => ({ args, source: verticalSource }),
    template: \`
      <ui-diagram v-bind="args">
        <template #source>
          <ui-code-block :source="source" embedded />
        </template>
      </ui-diagram>
    \`,
  }),
}`,...c.parameters?.docs?.source}}}})))()}i();export{R as Default,z as Loading,B as Unavailable,c as Vertical,V as Wide,e as __namedExportsOrder,L as default};