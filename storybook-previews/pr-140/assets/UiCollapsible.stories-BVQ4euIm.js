import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{Mt as t,jt as n}from"./iframe-B4t-Affk.js";import{n as r,t as i}from"./UiText-zCC_ZHQx.js";import{n as a,t as o}from"./UiCollapsible--x1yvKDt.js";var s,c,l,u,d,f,p,m,h,g;function _(){return(_=e((()=>{n(),a(),r(),t(),{expect:s,waitFor:c}=__STORYBOOK_MODULE_TEST__,l={title:`Molecules/Collapsible`,component:o,parameters:{docs:{description:{component:`A reusable disclosure component with native keyboard interaction, controlled or uncontrolled expansion, optional metadata and configurable presentation.`}}},args:{summary:`Project access`,content:`Only project members can view draft changes.`,meta:``,open:!1,variant:`default`,indicatorPosition:`start`},argTypes:{summary:{control:`text`},content:{control:`text`},meta:{control:`text`},open:{control:`boolean`},variant:{control:`select`,options:[`default`,`compact`]},indicatorPosition:{control:`select`,options:[`start`,`end`]}},render:e=>({components:{UiCollapsible:o,UiText:i},setup:()=>({args:e}),template:`
      <ui-collapsible
        :summary="args.summary"
        :open="args.open"
        :variant="args.variant"
        :indicator-position="args.indicatorPosition"
      >
        <template v-if="args.meta" #meta>
          {{ args.meta }}
        </template>

        <ui-text tone="secondary">
          {{ args.content }}
        </ui-text>
      </ui-collapsible>
    `})},u={},d={args:{open:!0}},f={args:{meta:`3 members`,open:!0}},p={args:{summary:`@deansu/core`,content:`Programmatic analysis`,variant:`compact`,indicatorPosition:`end`,open:!0}},m={args:{summary:`Permissions for collaborators outside the project workspace`,meta:`Read only`}},h={play:async({canvas:e,userEvent:t})=>{let n=e.getByText(`Project access`).closest(`summary`);if(!n)throw Error(`Missing disclosure summary.`);let r=e.getByText(`Only project members can view draft changes.`);await c(async()=>{await s(r).not.toBeVisible()}),await t.click(n),await c(async()=>{await s(r).toBeVisible()}),await t.click(n),await c(async()=>{await s(r).not.toBeVisible()})}},g=[`Default`,`Expanded`,`WithMetadata`,`Compact`,`LongSummary`,`PointerInteraction`],u.parameters={...u.parameters,docs:{...u.parameters?.docs,source:{originalSource:`{}`,...u.parameters?.docs?.source}}},d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{
  args: {
    open: true,
  },
}`,...d.parameters?.docs?.source}}},f.parameters={...f.parameters,docs:{...f.parameters?.docs,source:{originalSource:`{
  args: {
    meta: '3 members',
    open: true,
  },
}`,...f.parameters?.docs?.source}}},p.parameters={...p.parameters,docs:{...p.parameters?.docs,source:{originalSource:`{
  args: {
    summary: '@deansu/core',
    content: 'Programmatic analysis',
    variant: 'compact',
    indicatorPosition: 'end',
    open: true,
  },
}`,...p.parameters?.docs?.source}}},m.parameters={...m.parameters,docs:{...m.parameters?.docs,source:{originalSource:`{
  args: {
    summary: 'Permissions for collaborators outside the project workspace',
    meta: 'Read only',
  },
}`,...m.parameters?.docs?.source}}},h.parameters={...h.parameters,docs:{...h.parameters?.docs,source:{originalSource:`{
  play: async ({ canvas, userEvent }) => {
    const summary = canvas.getByText('Project access').closest('summary')

    if (!summary) {
      throw new Error('Missing disclosure summary.')
    }

    const content = canvas.getByText('Only project members can view draft changes.')

    await waitFor(async () => {
      await expect(content).not.toBeVisible()
    })

    await userEvent.click(summary)
    await waitFor(async () => {
      await expect(content).toBeVisible()
    })

    await userEvent.click(summary)
    await waitFor(async () => {
      await expect(content).not.toBeVisible()
    })
  },
}`,...h.parameters?.docs?.source}}}})))()}_();export{p as Compact,u as Default,d as Expanded,m as LongSummary,h as PointerInteraction,f as WithMetadata,g as __namedExportsOrder,l as default};