import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{F as t,Mt as n,jt as r,pt as i,yt as a}from"./iframe-DSKNY26s.js";import{n as o,t as s}from"./UiDependencyGraph-cSQQihBH.js";var c,l,u,d,f,p;function m(){return(m=e((()=>{c=[{id:`stylesheet`,label:`index.css`,description:`Stylesheet`,group:`documents`,tone:`neutral`},{id:`markup`,label:`index.html`,description:`Markup document`,group:`documents`,tone:`neutral`},{id:`class-definition`,label:`.button`,description:`Class definition`,group:`occurrences`,tone:`success`},{id:`property-definition`,label:`--accent`,description:`Property definition`,group:`occurrences`,tone:`success`},{id:`property-reference`,label:`--accent`,description:`Property reference`,group:`occurrences`,tone:`information`},{id:`class-reference`,label:`.button`,description:`Class reference`,group:`occurrences`,tone:`information`},{id:`class-symbol`,label:`.button`,description:`Class`,group:`symbols`,tone:`primary`},{id:`property-symbol`,label:`--accent`,description:`Custom property`,group:`symbols`,tone:`primary`}],l=[{id:`contains-class-definition`,source:`stylesheet`,target:`class-definition`,label:`Contains`},{id:`contains-property-definition`,source:`stylesheet`,target:`property-definition`,label:`Contains`},{id:`contains-property-reference`,source:`stylesheet`,target:`property-reference`,label:`Contains`},{id:`contains-class-reference`,source:`markup`,target:`class-reference`,label:`Contains`},{id:`defines-class`,source:`class-definition`,target:`class-symbol`,label:`Defines`,tone:`success`},{id:`references-class`,source:`class-reference`,target:`class-symbol`,label:`References`,tone:`information`},{id:`defines-property`,source:`property-definition`,target:`property-symbol`,label:`Defines`,tone:`success`},{id:`references-property`,source:`property-reference`,target:`property-symbol`,label:`References`,tone:`information`},{id:`property-dependency`,source:`property-reference`,target:`property-definition`,label:`Depends on`,tone:`information`,dashed:!0}],u=[...c,{id:`first-candidate`,label:`.button`,description:`color: red`,group:`candidates`,tone:`warning`},{id:`second-candidate`,label:`.button`,description:`color: blue`,group:`candidates`,tone:`warning`}],d=[...l,{id:`contains-first-candidate`,source:`stylesheet`,target:`first-candidate`,label:`Contains`},{id:`contains-second-candidate`,source:`stylesheet`,target:`second-candidate`,label:`Contains`},{id:`potential-conflict`,source:`first-candidate`,target:`second-candidate`,label:`Potential conflict`,tone:`warning`,directed:!1,dashed:!0}],f=Array.from({length:1500},(e,t)=>({id:`node-${t}`,label:`Node ${t}`,description:`Custom property`,tone:`primary`})),p=Array.from({length:1499},(e,t)=>({id:`edge-${t}`,source:`node-${t}`,target:`node-${t+1}`,label:`Depends on`,tone:`information`,dashed:!0}))})))()}var h,g,_,v,y,b,x,S,C,w,T,E,D;function O(){return(O=e((()=>{r(),o(),t(),m(),n(),{useArgs:h}=__STORYBOOK_MODULE_PREVIEW_API__,{expect:g,fn:_}=__STORYBOOK_MODULE_TEST__,v={title:`Organisms/DependencyGraph`,component:s,parameters:{layout:`padded`,docs:{description:{component:`An interactive dependency graph with semantic node and relationship tones, zooming, panning, keyboard navigation and an accessible relationship list. Graph data and selection are controlled by the consuming application.`}}},args:{nodes:c,edges:l,modelValue:null,label:`Style dependency graph`,disabled:!1,emptyMessage:`No graph nodes available.`,"onUpdate:modelValue":_()},argTypes:{nodes:{control:`object`,description:`Graph nodes supplied by the consumer.`},edges:{control:`object`,description:`Relationships between graph nodes.`},modelValue:{control:`text`,description:`The selected node identifier, or null.`},label:{control:`text`,description:`Accessible name of the graph.`},disabled:{control:`boolean`,description:`Disable graph interaction.`},emptyMessage:{control:`text`,description:`Message displayed when no nodes are available.`},"onUpdate:modelValue":{control:!1}},render:e=>{let[,t]=h();return{components:{UiDependencyGraph:s},setup(){let n=a(e.modelValue);return i(()=>e.modelValue,e=>{n.value=e}),{args:e,selection:n,updateSelection:function(r){n.value=r,t({modelValue:r}),e[`onUpdate:modelValue`]?.(r)}}},template:`
        <ui-dependency-graph
          :nodes="args.nodes"
          :edges="args.edges"
          :model-value="selection"
          :label="args.label"
          :disabled="args.disabled"
          :empty-message="args.emptyMessage"
          @update:model-value="updateSelection"
        />
      `}}},y={},b={args:{modelValue:`class-symbol`}},x={args:{nodes:u,edges:d,modelValue:`first-candidate`}},S={args:{nodes:[],edges:[]},play:async({canvas:e,args:t})=>{await g(e.getByText(t.emptyMessage??`No graph nodes available.`)).toBeVisible(),await g(e.queryByRole(`button`,{name:`Zoom in`})).not.toBeInTheDocument()}},C={args:{disabled:!0,modelValue:`class-symbol`},play:async({canvas:e})=>{await g(e.getByRole(`button`,{name:`Zoom in`})).toBeDisabled(),await g(e.getByRole(`button`,{name:`Zoom out`})).toBeDisabled()}},w={args:{nodes:f,edges:p},parameters:{docs:{description:{story:`A representative graph containing 1,500 nodes and 1,499 relationships. The canvas uses viewport-aware rendering, while the relationship list retains access to the complete graph.`}}}},T={tags:[`!autodocs`],play:async({canvas:e,userEvent:t,args:n})=>{let r=e.getByRole(`button`,{name:/^\.button Class definition$/});await t.click(r),await g(n[`onUpdate:modelValue`]).toHaveBeenCalledWith(`class-definition`),await g(r).toHaveAttribute(`aria-pressed`,`true`)}},E={tags:[`!autodocs`],play:async({canvas:e,userEvent:t,args:n})=>{await t.click(e.getByRole(`radio`,{name:`List`})),await g(e.getByRole(`group`,{name:`${n.label} list`})).toBeVisible();let r=e.getByRole(`button`,{name:/^\.button Class definition$/});await t.click(r),await g(n[`onUpdate:modelValue`]).toHaveBeenCalledWith(`class-definition`),await g(r).toHaveAttribute(`aria-pressed`,`true`),await t.click(e.getByRole(`radio`,{name:`Graph`})),await g(e.getByRole(`button`,{name:/^\.button Class definition$/})).toHaveAttribute(`aria-pressed`,`true`)}},D=[`Default`,`WithSelection`,`PotentialConflicts`,`Empty`,`Disabled`,`LargeGraph`,`Selection`,`ListPresentation`],y.parameters={...y.parameters,docs:{...y.parameters?.docs,source:{originalSource:`{}`,...y.parameters?.docs?.source}}},b.parameters={...b.parameters,docs:{...b.parameters?.docs,source:{originalSource:`{
  args: {
    modelValue: 'class-symbol',
  },
}`,...b.parameters?.docs?.source}}},x.parameters={...x.parameters,docs:{...x.parameters?.docs,source:{originalSource:`{
  args: {
    nodes: conflictGraphNodes,
    edges: conflictGraphEdges,
    modelValue: 'first-candidate',
  },
}`,...x.parameters?.docs?.source}}},S.parameters={...S.parameters,docs:{...S.parameters?.docs,source:{originalSource:`{
  args: {
    nodes: [],
    edges: [],
  },
  play: async ({ canvas, args }) => {
    await expect(canvas.getByText(args.emptyMessage ?? 'No graph nodes available.')).toBeVisible()

    await expect(canvas.queryByRole('button', { name: 'Zoom in' })).not.toBeInTheDocument()
  },
}`,...S.parameters?.docs?.source}}},C.parameters={...C.parameters,docs:{...C.parameters?.docs,source:{originalSource:`{
  args: {
    disabled: true,
    modelValue: 'class-symbol',
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Zoom in' })).toBeDisabled()

    await expect(canvas.getByRole('button', { name: 'Zoom out' })).toBeDisabled()
  },
}`,...C.parameters?.docs?.source}}},w.parameters={...w.parameters,docs:{...w.parameters?.docs,source:{originalSource:`{
  args: {
    nodes: largeGraphNodes,
    edges: largeGraphEdges,
  },
  parameters: {
    docs: {
      description: {
        story:
          'A representative graph containing 1,500 nodes and 1,499 relationships. The canvas uses viewport-aware rendering, while the relationship list retains access to the complete graph.',
      },
    },
  },
}`,...w.parameters?.docs?.source}}},T.parameters={...T.parameters,docs:{...T.parameters?.docs,source:{originalSource:`{
  tags: ['!autodocs'],
  play: async ({ canvas, userEvent, args }) => {
    const node = canvas.getByRole('button', {
      name: /^\\.button Class definition$/,
    })

    await userEvent.click(node)

    await expect(args['onUpdate:modelValue']).toHaveBeenCalledWith('class-definition')

    await expect(node).toHaveAttribute('aria-pressed', 'true')
  },
}`,...T.parameters?.docs?.source}}},E.parameters={...E.parameters,docs:{...E.parameters?.docs,source:{originalSource:`{
  tags: ['!autodocs'],
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('radio', { name: 'List' }))

    await expect(canvas.getByRole('group', { name: \`\${args.label} list\` })).toBeVisible()

    const node = canvas.getByRole('button', {
      name: /^\\.button Class definition$/,
    })

    await userEvent.click(node)

    await expect(args['onUpdate:modelValue']).toHaveBeenCalledWith('class-definition')

    await expect(node).toHaveAttribute('aria-pressed', 'true')

    await userEvent.click(canvas.getByRole('radio', { name: 'Graph' }))

    await expect(
      canvas.getByRole('button', {
        name: /^\\.button Class definition$/,
      }),
    ).toHaveAttribute('aria-pressed', 'true')
  },
}`,...E.parameters?.docs?.source}}}})))()}O();export{y as Default,C as Disabled,S as Empty,w as LargeGraph,E as ListPresentation,x as PotentialConflicts,T as Selection,b as WithSelection,D as __namedExportsOrder,v as default};