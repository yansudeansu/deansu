import{n}from"./rolldown-runtime-Dxh6kD9_.js";import{F as o,Mt as e,jt as r,yt as i}from"./iframe-CQbUwMV_.js";import{n as a,t}from"./UiButton-_lZS-Z0d.js";import{n as s,t as c}from"./UiDialog-SukD3Yuy.js";var l,u,d,f,p,m;function h(){return(h=n((()=>{r(),a(),s(),o(),e(),{expect:l,waitFor:u}=__STORYBOOK_MODULE_TEST__,d={title:`Molecules/Dialog`,component:c,args:{open:!1,heading:`Discard changes?`,description:`Unsaved changes will be lost.`},argTypes:{open:{control:!1}},render:n=>({components:{UiButton:t,UiDialog:c},setup:()=>({args:n,open:i(n.open)}),template:`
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
    `})},f={args:{open:!0}},p={play:async({canvas:n,userEvent:o})=>{let e=n.getByRole(`button`,{name:`Open dialog`});e.focus(),await o.keyboard(`{Enter}`);let r=await n.findByRole(`dialog`,{name:`Discard changes?`});await l(r).toHaveAccessibleDescription(`Unsaved changes will be lost.`),await l(n.getByRole(`button`,{name:`Cancel`})).toHaveFocus(),await o.keyboard(`{Enter}`),await u(()=>l(r).not.toBeVisible()),await l(e).toHaveFocus()}},m=[`Default`,`Keyboard`],f.parameters={...f.parameters,docs:{...f.parameters?.docs,source:{originalSource:`{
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