import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{F as t,Mt as n,jt as r,pt as i,yt as a}from"./iframe-B4t-Affk.js";import{n as o,t as s}from"./UiSegmentedControl-BQS3YXAt.js";var c,l,u,d,f,p,m,h,g,_,v,y,b;function x(){return(x=e((()=>{r(),o(),t(),n(),{useArgs:c}=__STORYBOOK_MODULE_PREVIEW_API__,{expect:l,fn:u}=__STORYBOOK_MODULE_TEST__,d=[{value:`all`,label:`All`},{value:`classes`,label:`Classes`},{value:`properties`,label:`Custom properties`}],f=[{value:`light`,label:`Light`,icon:`sun`},{value:`system`,label:`System`,icon:`monitor`},{value:`dark`,label:`Dark`,icon:`moon`}],p={title:`Molecules/Segmented Control`,component:s,parameters:{layout:`centered`,docs:{description:{component:`A single-selection control built on native radio inputs. Options support text, icons or both, with accessible labels and native keyboard navigation.`}}},args:{modelValue:`all`,options:d,label:`Relationship type`,iconOnly:!1,disabled:!1,"onUpdate:modelValue":u()},argTypes:{modelValue:{control:`text`,description:`Selected value. Must match the value of an available option.`},options:{control:`object`,description:`Available options, each containing a value, label and optional icon.`},label:{control:`text`,description:`Accessible name of the radio group.`},iconOnly:{control:`boolean`,description:`Hide visible labels for options that provide an icon.`},disabled:{control:`boolean`},"onUpdate:modelValue":{control:!1}},render:e=>{let[,t]=c();return{components:{UiSegmentedControl:s},setup(){let n=a(e.modelValue);return i(()=>e.modelValue,e=>{n.value=e}),{args:e,selection:n,updateValue:function(r){n.value=r,t({modelValue:r}),e[`onUpdate:modelValue`]?.(r)}}},template:`
        <ui-segmented-control
          :model-value="selection"
          :options="args.options"
          :label="args.label"
          :icon-only="args.iconOnly"
          :disabled="args.disabled"
          @update:model-value="updateValue"
        />
      `}}},m={},h={args:{modelValue:`system`,options:f,label:`Appearance`}},g={args:{modelValue:`system`,options:f,label:`Appearance`,iconOnly:!0}},_={args:{modelValue:`system`,options:[{value:`light`,label:`Light`,icon:`sun`},{value:`system`,label:`System`},{value:`dark`,label:`Dark`,icon:`moon`}],label:`Appearance`,iconOnly:!0},parameters:{docs:{description:{story:`Options without an icon retain their visible text label in icon-only mode.`}}}},v={args:{disabled:!0}},y={tags:[`!autodocs`],play:async({canvas:e,userEvent:t,args:n})=>{let r=e.getByRole(`radio`,{name:`All`}),i=e.getByRole(`radio`,{name:`Classes`});await l(r).toBeChecked(),await l(i).not.toBeChecked(),r.focus(),await l(r).toHaveFocus(),await t.keyboard(`{ArrowRight}`),await l(i).toHaveFocus(),await l(i).toBeChecked(),await l(r).not.toBeChecked(),await l(n[`onUpdate:modelValue`]).toHaveBeenLastCalledWith(`classes`),await t.keyboard(`{ArrowLeft}`),await l(r).toHaveFocus(),await l(r).toBeChecked(),await l(i).not.toBeChecked(),await l(n[`onUpdate:modelValue`]).toHaveBeenLastCalledWith(`all`)}},b=[`Text`,`WithIcons`,`IconOnly`,`MixedOptions`,`Disabled`,`KeyboardNavigation`],m.parameters={...m.parameters,docs:{...m.parameters?.docs,source:{originalSource:`{}`,...m.parameters?.docs?.source}}},h.parameters={...h.parameters,docs:{...h.parameters?.docs,source:{originalSource:`{
  args: {
    modelValue: 'system',
    options: appearanceOptions,
    label: 'Appearance',
  },
}`,...h.parameters?.docs?.source}}},g.parameters={...g.parameters,docs:{...g.parameters?.docs,source:{originalSource:`{
  args: {
    modelValue: 'system',
    options: appearanceOptions,
    label: 'Appearance',
    iconOnly: true,
  },
}`,...g.parameters?.docs?.source}}},_.parameters={..._.parameters,docs:{..._.parameters?.docs,source:{originalSource:`{
  args: {
    modelValue: 'system',
    options: [
      { value: 'light', label: 'Light', icon: 'sun' },
      { value: 'system', label: 'System' },
      { value: 'dark', label: 'Dark', icon: 'moon' },
    ],
    label: 'Appearance',
    iconOnly: true,
  },
  parameters: {
    docs: {
      description: {
        story: 'Options without an icon retain their visible text label in icon-only mode.',
      },
    },
  },
}`,..._.parameters?.docs?.source}}},v.parameters={...v.parameters,docs:{...v.parameters?.docs,source:{originalSource:`{
  args: {
    disabled: true,
  },
}`,...v.parameters?.docs?.source}}},y.parameters={...y.parameters,docs:{...y.parameters?.docs,source:{originalSource:`{
  tags: ['!autodocs'],
  play: async ({ canvas, userEvent, args }) => {
    const all = canvas.getByRole('radio', { name: 'All' })
    const classes = canvas.getByRole('radio', { name: 'Classes' })

    await expect(all).toBeChecked()
    await expect(classes).not.toBeChecked()

    all.focus()

    await expect(all).toHaveFocus()

    await userEvent.keyboard('{ArrowRight}')

    await expect(classes).toHaveFocus()
    await expect(classes).toBeChecked()
    await expect(all).not.toBeChecked()
    await expect(args['onUpdate:modelValue']).toHaveBeenLastCalledWith('classes')

    await userEvent.keyboard('{ArrowLeft}')

    await expect(all).toHaveFocus()
    await expect(all).toBeChecked()
    await expect(classes).not.toBeChecked()
    await expect(args['onUpdate:modelValue']).toHaveBeenLastCalledWith('all')
  },
}`,...y.parameters?.docs?.source}}}})))()}x();export{v as Disabled,g as IconOnly,y as KeyboardNavigation,_ as MixedOptions,m as Text,h as WithIcons,b as __namedExportsOrder,p as default};