import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{Mt as t,jt as n}from"./iframe-DSKNY26s.js";import{n as r,t as i}from"./UiText-D_aatlJk.js";import{n as a,t as o}from"./UiDetails-BHxcij5b.js";var s,c,l,u,d,f,p;function m(){return(m=e((()=>{n(),a(),r(),t(),{expect:s}=__STORYBOOK_MODULE_TEST__,c={title:`Molecules/Details`,component:o,parameters:{docs:{description:{component:`An expandable section with a summary, optional metadata and supporting content. Uses native disclosure semantics and keyboard interaction.`}}},args:{label:`Project access`,meta:``,content:`Only project members can view draft changes.`,initiallyOpen:!1},argTypes:{label:{control:`text`},meta:{control:`text`},content:{control:`text`},initiallyOpen:{control:`boolean`}},render:e=>({components:{UiDetails:o,UiText:i},setup:()=>({args:e}),template:`
      <ui-details :open="args.initiallyOpen" :summary="args.label">

        <template v-if="args.meta" #meta>
          {{ args.meta }}
        </template>

        <ui-text tone="secondary">
          {{ args.content }}
        </ui-text>
      </ui-details>
    `})},l={},u={args:{meta:`3 members`,initiallyOpen:!0}},d={args:{label:`Permissions for collaborators outside the project workspace`,meta:`Read only`}},f={play:async({canvas:e,userEvent:t})=>{let n=e.getByText(`Project access`).closest(`summary`);if(!n)throw Error(`Missing disclosure summary.`);let r=e.getByText(`Only project members can view draft changes.`);await s(r).not.toBeVisible(),await t.click(n),await s(r).toBeVisible(),await t.click(n),await s(r).not.toBeVisible()}},p=[`Default`,`WithMetadata`,`LongLabel`,`PointerInteraction`],l.parameters={...l.parameters,docs:{...l.parameters?.docs,source:{originalSource:`{}`,...l.parameters?.docs?.source}}},u.parameters={...u.parameters,docs:{...u.parameters?.docs,source:{originalSource:`{
  args: {
    meta: '3 members',
    initiallyOpen: true,
  },
}`,...u.parameters?.docs?.source}}},d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{
  args: {
    label: 'Permissions for collaborators outside the project workspace',
    meta: 'Read only',
  },
}`,...d.parameters?.docs?.source}}},f.parameters={...f.parameters,docs:{...f.parameters?.docs,source:{originalSource:`{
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
}`,...f.parameters?.docs?.source}}}})))()}m();export{l as Default,d as LongLabel,f as PointerInteraction,u as WithMetadata,p as __namedExportsOrder,c as default};