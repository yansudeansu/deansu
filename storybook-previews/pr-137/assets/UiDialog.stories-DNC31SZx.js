import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{F as t,Mt as n,jt as r,yt as i}from"./iframe-CDWRA6-l.js";import{n as a,t as o}from"./UiButton-DNBuim_6.js";import{n as s,t as c}from"./UiDialog-50XvFyp7.js";var l,u,d,f,p,m;function h(){return(h=e((()=>{r(),a(),s(),t(),n(),{expect:l,waitFor:u}=__STORYBOOK_MODULE_TEST__,d={title:`Molecules/Dialog`,component:c,args:{open:!1,heading:`Discard changes?`,description:`Unsaved changes will be lost.`},argTypes:{open:{control:!1}},render:e=>({components:{UiButton:o,UiDialog:c},setup:()=>({args:e,open:i(e.open)}),template:`
      <div>
        <ui-button @click="open = true">
          Open dialog
        </ui-button>

        <ui-dialog
          v-model:open="open"
          :heading="args.heading"
          :description="args.description"
        >
          <template #actions>
            <ui-button variant="secondary" @click="open = false">
              Cancel
            </ui-button>

            <ui-button @click="open = false">
              Discard
            </ui-button>
          </template>
        </ui-dialog>
      </div>
    `})},f={args:{open:!0}},p={play:async({canvas:e,userEvent:t})=>{let n=e.getByRole(`button`,{name:`Open dialog`});n.focus(),await t.keyboard(`{Enter}`);let r=await e.findByRole(`dialog`,{name:`Discard changes?`});await l(r).toHaveAccessibleDescription(`Unsaved changes will be lost.`),await l(e.getByRole(`button`,{name:`Cancel`})).toHaveFocus(),await t.keyboard(`{Enter}`),await u(()=>l(r).not.toBeVisible()),await l(n).toHaveFocus()}},m=[`Default`,`Keyboard`],f.parameters={...f.parameters,docs:{...f.parameters?.docs,source:{originalSource:`{
  args: { open: true },
}`,...f.parameters?.docs?.source}}},p.parameters={...p.parameters,docs:{...p.parameters?.docs,source:{originalSource:`{
  play: async ({ canvas, userEvent }) => {
    const trigger = canvas.getByRole('button', { name: 'Open dialog' })

    trigger.focus()

    await userEvent.keyboard('{Enter}')

    const dialog = await canvas.findByRole('dialog', {
      name: 'Discard changes?',
    })

    await expect(dialog).toHaveAccessibleDescription('Unsaved changes will be lost.')

    await expect(canvas.getByRole('button', { name: 'Cancel' })).toHaveFocus()

    await userEvent.keyboard('{Enter}')

    await waitFor(() => expect(dialog).not.toBeVisible())

    await expect(trigger).toHaveFocus()
  },
}`,...p.parameters?.docs?.source}}}})))()}h();export{f as Default,p as Keyboard,m as __namedExportsOrder,d as default};