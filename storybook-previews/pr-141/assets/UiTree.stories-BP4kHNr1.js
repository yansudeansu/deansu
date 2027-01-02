import{n}from"./rolldown-runtime-Dxh6kD9_.js";import{F as o,Mt as e,jt as r,yt as i}from"./iframe-CQbUwMV_.js";import{n as a,t}from"./UiTree-CUXdH4kt.js";var s,c,l,u,d,f,p,m,h,g;function _(){return(_=n((()=>{r(),a(),o(),e(),{expect:s}=__STORYBOOK_MODULE_TEST__,c=[{id:`src`,label:`src`,icon:`folder`,expandedIcon:`folder-open`,children:[{id:`app`,label:`App.vue`,icon:`file`},{id:`card`,label:`Card.vue`,icon:`file`}]},{id:`styles`,label:`styles`,icon:`folder`,expandedIcon:`folder-open`,children:[{id:`tokens`,label:`tokens.css`,icon:`file`},{id:`global`,label:`global.css`,icon:`file`}]}],l=[{id:`article`,label:`article.card`,children:[{id:`title`,label:`h2.card-title`},{id:`content`,label:`div.card-content`,children:[{id:`paragraph`,label:`p`}]}]}],u={title:`Organisms/Tree`,component:t,args:{nodes:c,modelValue:`card`,expanded:[`src`,`styles`],label:`Files`},render:n=>({components:{UiTree:t},setup(){return{args:n,selected:i(n.modelValue),expanded:i(n.expanded)}},template:`
      <ui-tree
        v-model="selected"
        v-model:expanded="expanded"
        :nodes="args.nodes"
        :label="args.label"
      />
    `})},d={},f={args:{nodes:l,modelValue:`article`,expanded:[`article`,`content`],label:`Elements`}},p={args:{expanded:[],modelValue:null}},m={args:{nodes:[],expanded:[],modelValue:null}},h={args:{...f.args},play:async({canvas:n,userEvent:o})=>{let e=n.getByRole(`treeitem`,{name:`article.card`});e.focus(),await o.keyboard(`{ArrowRight}`);let r=n.getByRole(`treeitem`,{name:`h2.card-title`});await s(r).toHaveFocus(),await o.keyboard(`{Enter}`),await s(r).toHaveAttribute(`aria-selected`,`true`),await o.keyboard(`{ArrowLeft}`),await s(e).toHaveFocus(),await o.keyboard(`{ArrowLeft}`),await s(e).toHaveAttribute(`aria-expanded`,`false`)}},g=[`FileHierarchy`,`ElementHierarchy`,`Collapsed`,`Empty`,`KeyboardNavigation`],d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{}`,...d.parameters?.docs?.source}}},f.parameters={...f.parameters,docs:{...f.parameters?.docs,source:{originalSource:`{
  args: {
    nodes: elements,
    modelValue: 'article',
    expanded: ['article', 'content'],
    label: 'Elements',
  },
}`,...f.parameters?.docs?.source}}},p.parameters={...p.parameters,docs:{...p.parameters?.docs,source:{originalSource:`{
  args: { expanded: [], modelValue: null },
}`,...p.parameters?.docs?.source}}},m.parameters={...m.parameters,docs:{...m.parameters?.docs,source:{originalSource:`{
  args: { nodes: [], expanded: [], modelValue: null },
}`,...m.parameters?.docs?.source}}},h.parameters={...h.parameters,docs:{...h.parameters?.docs,source:{originalSource:`{
  args: {
    ...ElementHierarchy.args,
  },
  play: async ({ canvas, userEvent }) => {
    const article = canvas.getByRole('treeitem', {
      name: 'article.card',
    })

    article.focus()
    await userEvent.keyboard('{ArrowRight}')

    const title = canvas.getByRole('treeitem', {
      name: 'h2.card-title',
    })

    await expect(title).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await expect(title).toHaveAttribute('aria-selected', 'true')

    await userEvent.keyboard('{ArrowLeft}')
    await expect(article).toHaveFocus()

    await userEvent.keyboard('{ArrowLeft}')
    await expect(article).toHaveAttribute('aria-expanded', 'false')
  },
}`,...h.parameters?.docs?.source}}}})))()}_();export{p as Collapsed,f as ElementHierarchy,m as Empty,d as FileHierarchy,h as KeyboardNavigation,g as __namedExportsOrder,u as default};