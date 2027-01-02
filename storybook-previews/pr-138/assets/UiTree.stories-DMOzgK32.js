import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{F as t,Mt as n,jt as r,yt as i}from"./iframe-B4t-Affk.js";import{n as a,t as o}from"./UiTree-D4DguhlK.js";var s,c,l,u,d,f,p,m,h,g;function _(){return(_=e((()=>{r(),a(),t(),n(),{expect:s}=__STORYBOOK_MODULE_TEST__,c=[{id:`src`,label:`src`,icon:`folder`,expandedIcon:`folder-open`,children:[{id:`app`,label:`App.vue`,icon:`file`},{id:`card`,label:`Card.vue`,icon:`file`}]},{id:`styles`,label:`styles`,icon:`folder`,expandedIcon:`folder-open`,children:[{id:`tokens`,label:`tokens.css`,icon:`file`},{id:`global`,label:`global.css`,icon:`file`}]}],l=[{id:`article`,label:`article.card`,children:[{id:`title`,label:`h2.card-title`},{id:`content`,label:`div.card-content`,children:[{id:`paragraph`,label:`p`}]}]}],u={title:`Organisms/Tree`,component:o,args:{nodes:c,modelValue:`card`,expanded:[`src`,`styles`],label:`Files`},render:e=>({components:{UiTree:o},setup(){return{args:e,selected:i(e.modelValue),expanded:i(e.expanded)}},template:`
      <ui-tree
        v-model="selected"
        v-model:expanded="expanded"
        :nodes="args.nodes"
        :label="args.label"
      />
    `})},d={},f={args:{nodes:l,modelValue:`article`,expanded:[`article`,`content`],label:`Elements`}},p={args:{expanded:[],modelValue:null}},m={args:{nodes:[],expanded:[],modelValue:null}},h={args:{...f.args},play:async({canvas:e,userEvent:t})=>{let n=e.getByRole(`treeitem`,{name:`article.card`});n.focus(),await t.keyboard(`{ArrowRight}`);let r=e.getByRole(`treeitem`,{name:`h2.card-title`});await s(r).toHaveFocus(),await t.keyboard(`{Enter}`),await s(r).toHaveAttribute(`aria-selected`,`true`),await t.keyboard(`{ArrowLeft}`),await s(n).toHaveFocus(),await t.keyboard(`{ArrowLeft}`),await s(n).toHaveAttribute(`aria-expanded`,`false`)}},g=[`FileHierarchy`,`ElementHierarchy`,`Collapsed`,`Empty`,`KeyboardNavigation`],d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{}`,...d.parameters?.docs?.source}}},f.parameters={...f.parameters,docs:{...f.parameters?.docs,source:{originalSource:`{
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