import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{Mt as t,jt as n}from"./iframe-CDWRA6-l.js";import{n as r,t as i}from"./UiSourceLocation-DgYESY11.js";var a,o,s,c,l,u,d,f,p,m;function h(){return(h=e((()=>{n(),r(),t(),{expect:a,fn:o}=__STORYBOOK_MODULE_TEST__,s={title:`Molecules/Source Location`,component:i,args:{label:`Card.vue:13:3`,disabled:!1,readOnly:!1,onNavigate:o()}},c={},l={args:{label:`styles/global.css:4:1`}},u={args:{label:`src/components/shared/cards/Card.vue:128:16`}},d={args:{disabled:!0}},f={args:{readOnly:!0}},p={play:async({canvas:e,userEvent:t,args:n})=>{await t.tab(),await a(e.getByRole(`button`,{name:`Card.vue:13:3`})).toHaveFocus(),await t.keyboard(`{Enter}`),await a(n.onNavigate).toHaveBeenCalled()}},m=[`Default`,`Stylesheet`,`LongPath`,`Disabled`,`ReadOnly`,`KeyboardNavigation`],c.parameters={...c.parameters,docs:{...c.parameters?.docs,source:{originalSource:`{}`,...c.parameters?.docs?.source}}},l.parameters={...l.parameters,docs:{...l.parameters?.docs,source:{originalSource:`{
  args: {
    label: 'styles/global.css:4:1',
  },
}`,...l.parameters?.docs?.source}}},u.parameters={...u.parameters,docs:{...u.parameters?.docs,source:{originalSource:`{
  args: {
    label: 'src/components/shared/cards/Card.vue:128:16',
  },
}`,...u.parameters?.docs?.source}}},d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{
  args: {
    disabled: true,
  },
}`,...d.parameters?.docs?.source}}},f.parameters={...f.parameters,docs:{...f.parameters?.docs,source:{originalSource:`{
  args: {
    readOnly: true,
  },
}`,...f.parameters?.docs?.source}}},p.parameters={...p.parameters,docs:{...p.parameters?.docs,source:{originalSource:`{
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.tab()

    await expect(canvas.getByRole('button', { name: 'Card.vue:13:3' })).toHaveFocus()

    await userEvent.keyboard('{Enter}')
    await expect(args.onNavigate).toHaveBeenCalled()
  },
}`,...p.parameters?.docs?.source}}}})))()}h();export{c as Default,d as Disabled,p as KeyboardNavigation,u as LongPath,f as ReadOnly,l as Stylesheet,m as __namedExportsOrder,s as default};