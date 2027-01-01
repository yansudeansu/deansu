import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{Mt as t,jt as n}from"./iframe-B4t-Affk.js";import{n as r,t as i}from"./UiButton-D0Bt0ur4.js";import{n as a,t as o}from"./UiIcon-DrSEIQBh.js";import{n as s,t as c}from"./UiTooltip-BTLMUVo8.js";var l,u,d,f,p,m,h,g,_,v,y,b,x,S,C,w;function T(){return(T=e((()=>{n(),r(),a(),s(),t(),{expect:l}=__STORYBOOK_MODULE_TEST__,u={title:`Atoms/Tooltip`,component:c,parameters:{layout:`centered`,docs:{description:{component:`Contextual information displayed on pointer hover or keyboard focus. Press Escape to dismiss the tooltip without moving focus.`}}},args:{text:`Discover relationships between CSS declarations.`,label:`Analyze styles`,placement:`top`,alignment:`center`,openDelay:400,disabled:!1,decorative:!1,iconOnly:!1},argTypes:{text:{control:`text`,description:`Content displayed inside the tooltip.`},label:{control:`text`,description:`Visible content or accessible name of the trigger.`,table:{category:`Story`}},iconOnly:{control:`boolean`,description:`Render the example trigger as an icon-only button.`,table:{category:`Story`}},placement:{control:`inline-radio`,options:[`top`,`bottom`,`left`,`right`]},alignment:{control:`inline-radio`,options:[`start`,`center`,`end`]},openDelay:{control:{type:`number`,min:0,max:2e3,step:100},description:`Opening delay in milliseconds for pointer hover. Keyboard focus opens immediately.`},disabled:{control:`boolean`,description:`Disable the tooltip without disabling its trigger.`},decorative:{control:`boolean`,description:`Hide the tooltip from assistive technology when its content is redundant.`}},render:e=>({components:{UiButton:i,UiIcon:o,UiTooltip:c},setup:()=>({args:e}),template:`
      <ui-tooltip
        v-slot="{ descriptionId }"
        :text="args.text"
        :placement="args.placement"
        :alignment="args.alignment"
        :open-delay="args.openDelay"
        :disabled="args.disabled"
        :decorative="args.decorative"
      >
        <ui-button
          variant="outline"
          :icon-only="args.iconOnly"
          :aria-label="args.iconOnly ? args.label : undefined"
          :aria-describedby="descriptionId"
        >
          <ui-icon v-if="args.iconOnly" name="search" />
          <template v-else>{{ args.label }}</template>
        </ui-button>
      </ui-tooltip>
    `})},d={},f={args:{placement:`bottom`}},p={args:{openDelay:0}},m={args:{openDelay:1e3}},h={args:{text:`Analyze your project to discover class references, custom property dependencies and potentially conflicting style declarations.`}},g={args:{text:`Search documentation`,label:`Search documentation`,decorative:!0,iconOnly:!0},parameters:{docs:{description:{story:`The tooltip repeats the accessible name of the icon-only button, so it is hidden from assistive technology to avoid duplicate announcements.`}}}},_={args:{disabled:!0}},v={tags:[`!autodocs`],args:{openDelay:0},play:async({canvas:e,userEvent:t,args:n})=>{let r=e.getByRole(`button`,{name:n.label});await l(e.queryByRole(`tooltip`)).not.toBeInTheDocument(),await t.hover(r);let i=await e.findByRole(`tooltip`);await l(i).toBeVisible(),await l(i).toHaveTextContent(n.text),await l(r).toHaveAccessibleDescription(n.text),await t.unhover(r),await l(i).not.toBeVisible(),await t.tab(),await l(r).toHaveFocus(),await l(i).toBeVisible(),await t.keyboard(`{Escape}`),await l(i).not.toBeVisible(),await l(r).toHaveFocus()}},y={tags:[`!autodocs`],args:{openDelay:0},play:async({canvas:e,userEvent:t,args:n})=>{let r=e.getByRole(`button`,{name:n.label});await t.hover(r);let i=await e.findByRole(`tooltip`);await l(i).toBeVisible(),await t.click(r),await l(i).not.toBeVisible(),await l(r).toHaveFocus(),await t.unhover(r),await l(i).not.toBeVisible(),await t.hover(r),await l(i).toBeVisible()}},b={args:{placement:`left`}},x={args:{placement:`right`}},S={args:{placement:`bottom`,alignment:`start`}},C={args:{placement:`bottom`,alignment:`end`}},w=[`Top`,`Bottom`,`Instant`,`Delayed`,`LongContent`,`Decorative`,`Disabled`,`HoverAndFocus`,`PointerActivation`,`Left`,`Right`,`StartAligned`,`EndAligned`],d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{}`,...d.parameters?.docs?.source}}},f.parameters={...f.parameters,docs:{...f.parameters?.docs,source:{originalSource:`{
  args: {
    placement: 'bottom',
  },
}`,...f.parameters?.docs?.source}}},p.parameters={...p.parameters,docs:{...p.parameters?.docs,source:{originalSource:`{
  args: {
    openDelay: 0,
  },
}`,...p.parameters?.docs?.source}}},m.parameters={...m.parameters,docs:{...m.parameters?.docs,source:{originalSource:`{
  args: {
    openDelay: 1000,
  },
}`,...m.parameters?.docs?.source}}},h.parameters={...h.parameters,docs:{...h.parameters?.docs,source:{originalSource:`{
  args: {
    text: 'Analyze your project to discover class references, custom property dependencies and potentially conflicting style declarations.',
  },
}`,...h.parameters?.docs?.source}}},g.parameters={...g.parameters,docs:{...g.parameters?.docs,source:{originalSource:`{
  args: {
    text: 'Search documentation',
    label: 'Search documentation',
    decorative: true,
    iconOnly: true,
  },
  parameters: {
    docs: {
      description: {
        story:
          'The tooltip repeats the accessible name of the icon-only button, so it is hidden from assistive technology to avoid duplicate announcements.',
      },
    },
  },
}`,...g.parameters?.docs?.source}}},_.parameters={..._.parameters,docs:{..._.parameters?.docs,source:{originalSource:`{
  args: {
    disabled: true,
  },
}`,..._.parameters?.docs?.source}}},v.parameters={...v.parameters,docs:{...v.parameters?.docs,source:{originalSource:`{
  tags: ['!autodocs'],
  args: {
    openDelay: 0,
  },
  play: async ({ canvas, userEvent, args }) => {
    const trigger = canvas.getByRole('button', { name: args.label })

    await expect(canvas.queryByRole('tooltip')).not.toBeInTheDocument()

    await userEvent.hover(trigger)

    const tooltip = await canvas.findByRole('tooltip')

    await expect(tooltip).toBeVisible()
    await expect(tooltip).toHaveTextContent(args.text)
    await expect(trigger).toHaveAccessibleDescription(args.text)

    await userEvent.unhover(trigger)

    await expect(tooltip).not.toBeVisible()

    await userEvent.tab()

    await expect(trigger).toHaveFocus()
    await expect(tooltip).toBeVisible()

    await userEvent.keyboard('{Escape}')

    await expect(tooltip).not.toBeVisible()
    await expect(trigger).toHaveFocus()
  },
}`,...v.parameters?.docs?.source}}},y.parameters={...y.parameters,docs:{...y.parameters?.docs,source:{originalSource:`{
  tags: ['!autodocs'],
  args: {
    openDelay: 0,
  },
  play: async ({ canvas, userEvent, args }) => {
    const trigger = canvas.getByRole('button', { name: args.label })

    await userEvent.hover(trigger)

    const tooltip = await canvas.findByRole('tooltip')

    await expect(tooltip).toBeVisible()

    await userEvent.click(trigger)

    await expect(tooltip).not.toBeVisible()
    await expect(trigger).toHaveFocus()

    await userEvent.unhover(trigger)
    await expect(tooltip).not.toBeVisible()

    await userEvent.hover(trigger)
    await expect(tooltip).toBeVisible()
  },
}`,...y.parameters?.docs?.source}}},b.parameters={...b.parameters,docs:{...b.parameters?.docs,source:{originalSource:`{
  args: { placement: 'left' },
}`,...b.parameters?.docs?.source}}},x.parameters={...x.parameters,docs:{...x.parameters?.docs,source:{originalSource:`{
  args: { placement: 'right' },
}`,...x.parameters?.docs?.source}}},S.parameters={...S.parameters,docs:{...S.parameters?.docs,source:{originalSource:`{
  args: { placement: 'bottom', alignment: 'start' },
}`,...S.parameters?.docs?.source}}},C.parameters={...C.parameters,docs:{...C.parameters?.docs,source:{originalSource:`{
  args: { placement: 'bottom', alignment: 'end' },
}`,...C.parameters?.docs?.source}}}})))()}T();export{f as Bottom,g as Decorative,m as Delayed,_ as Disabled,C as EndAligned,v as HoverAndFocus,p as Instant,b as Left,h as LongContent,y as PointerActivation,x as Right,S as StartAligned,d as Top,w as __namedExportsOrder,u as default};