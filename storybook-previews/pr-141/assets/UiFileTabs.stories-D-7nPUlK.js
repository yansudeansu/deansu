import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{F as t,Mt as n,W as r,ft as i,jt as a,nt as o,pt as s,yt as c}from"./iframe-ae5eoWIj.js";import{n as l,t as u}from"./UiButton-Dyqf21vW.js";import{n as d,t as f}from"./UiIconButton-3EJQohzx.js";import{n as p,t as m}from"./UiFileTabs-1Ara55CZ.js";import{n as h,t as g}from"./UiDialog-BsxmDbqG.js";import{n as _,t as v}from"./UiEmptyState-BCr1l8uj.js";import{n as y,t as b}from"./UiCodeEditor-ChuBmFgH.js";var x,S,C,w,T,E,D,O,k,A,j,M,N,P,F,I,L,R,z,B,V,H,U;function W(){return(W=e((()=>{a(),l(),h(),_(),p(),d(),y(),t(),n(),{expect:x,fn:S,waitFor:C}=__STORYBOOK_MODULE_TEST__,w=[{id:1,label:`tokens.css`},{id:2,label:`global.css`},{id:3,label:`buttons.css`}],T=[...w,{id:4,label:`layout.css`},{id:5,label:`typography.css`},{id:6,label:`forms.css`},{id:7,label:`utilities.css`},{id:8,label:`overrides.css`}],E={title:`Molecules/File Tabs`,component:m,parameters:{layout:`padded`,docs:{description:{component:`Accessible file tabs with keyboard navigation, horizontal scrolling and persistent panels. File contents and management actions are supplied through slots.`}}},args:{modelValue:1,files:w,label:`Stylesheets`,editor:!1,narrow:!1,"onUpdate:modelValue":S(),onRename:S()},argTypes:{modelValue:{control:`number`,description:`Identity of the selected file.`},files:{control:`object`,description:`Ordered files with stable identities and display labels.`},label:{control:`text`,description:`Accessible name of the tab list.`},editor:{control:`boolean`,description:`Render a code editor inside each file panel.`,table:{category:`Story`}},narrow:{control:`boolean`,description:`Constrain the available width to demonstrate overflow.`,table:{category:`Story`}},"onUpdate:modelValue":{control:!1},onRename:{control:!1}},render:e=>({components:{UiButton:u,UiDialog:g,UiEmptyState:v,UiFileTabs:m,UiIconButton:f,UiCodeEditor:b},setup(){let t=c(e.modelValue),n=c([...e.files]),a=c({1:`:root {
  --color-primary: #195fa3;
  --color-secondary: #505e70;
  --radius: 8px;
}`,2:`* {
  box-sizing: border-box;
}

body {
  margin: 0;
  padding: 24px;
  font-family: system-ui, sans-serif;
}`,3:`.button {
  padding: 10px 16px;
  border: 0;
  border-radius: var(--radius);
  background-color: var(--color-secondary);
  color: white;
}

.button.primary {
  background-color: var(--color-primary);
}`}),l=i(`tabs`),u=c(null),d=i(`addButton`),f=Math.max(0,...e.files.map(e=>e.id))+1,p=r(()=>n.value.map(t=>({...t,closable:e.allowEmpty||n.value.length>1,renamable:!0})));function m(e,t){if(!/^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*\.css$/.test(t))return`Enter a valid CSS filename.`;if(n.value.some(n=>n.id!==e&&n.label.toLowerCase()===t.toLowerCase()))return`A file with this name already exists.`}function h(r){let i=n.value,s=i.findIndex(e=>e.id===r);if(s===-1||!e.allowEmpty&&i.length<=1)return;let c=i.filter(e=>e.id!==r),u=c[s]??c[s-1];n.value=c,Reflect.deleteProperty(a.value,r),t.value===r&&(u?g(u.id):t.value=null),o(()=>{t.value===null?d.value?.querySelector(`button`)?.focus():l.value?.focusFile(t.value)})}s(()=>e.modelValue,e=>{t.value=e}),s(()=>e.files,e=>{n.value=[...e],f=Math.max(f,...e.map(e=>e.id+1)),e.some(e=>e.id===t.value)||(t.value=e[0]?.id??null)});function g(n){t.value=n,e[`onUpdate:modelValue`]?.(n)}return{args:e,displayFiles:p,documents:a,selection:t,selectFile:g,addFile:function(){let e=f;for(f+=1;m(e,`stylesheet-${e}.css`);)e=f,f+=1;let t={id:e,label:`stylesheet-${e}.css`};a.value[e]=``,n.value=[...n.value,t],g(e),o(()=>{let t=p.value.find(t=>t.id===e);t&&l.value?.requestRename(t)})},renameFile:function(t){e.onRename?.(t)},validateRename:m,commitRename:function(e,t){m(e,t)||(n.value=n.value.map(n=>n.id===e?{...n,label:t}:n))},requestClose:function(t){let r=n.value.find(e=>e.id===t);!r||!e.allowEmpty&&n.value.length<=1||(a.value[t]?u.value=r:h(t))},pendingRemoval:u,cancelRemoval:function(){u.value=null,o(()=>{l.value?.focusFile(t.value)})},confirmRemoval:function(){let e=u.value;u.value=null,e&&h(e.id)}}},template:`
      <div
        class="file-tabs-story"
        :class="{
          'file-tabs-story--narrow': args.narrow,
          'file-tabs-story--fill': args.fill,
        }"
      >
        <ui-file-tabs
          ref="tabs"
          :model-value="selection"
          :files="displayFiles"
          :label="args.label"
          :fill="args.fill ?? false"
          :validate-rename="validateRename"
          @update:model-value="selectFile"
          @rename="renameFile"
          @commit-rename="commitRename"
          @close="requestClose"
        >
          <template #actions>
            <div ref="addButton">
              <ui-icon-button
                icon="plus"
                label="Add stylesheet"
                size="sm"
                @click="addFile"
              />
            </div>
          </template>

          <template #empty>
            <ui-empty-state
              heading="No open files"
              :level="2"
              description="Add a stylesheet to begin editing."
              icon="file"
            />
          </template>

          <template #default="{ file }">
            <div v-if="args.editor" class="file-tabs-story__editor">
              <ui-code-editor
                v-model="documents[file.id]"
                :label="file.label"
                language="css"
                fill
              />
            </div>

            <div v-else class="file-tabs-story__content">
              {{ file.label }}
            </div>
          </template>
        </ui-file-tabs>

        <ui-dialog
          :open="pendingRemoval !== null"
          :heading="pendingRemoval ? 'Remove ' + pendingRemoval.label + '?' : 'Remove stylesheet'"
          description="This file and its contents will be permanently removed."
          @update:open="cancelRemoval"
        >
          <template #actions>
            <ui-button variant="secondary" @click="cancelRemoval">
              Cancel
            </ui-button>

            <ui-button @click="confirmRemoval">
              Remove file
            </ui-button>
          </template>
        </ui-dialog>
      </div>
    `})},D={play:async({canvas:e,userEvent:t,args:n})=>{let r=e.getByRole(`tab`,{name:`tokens.css`}),i=e.getByRole(`tab`,{name:`buttons.css`});await x(r).toHaveAttribute(`aria-selected`,`true`),await x(i).toHaveAttribute(`aria-selected`,`false`),await t.click(i),await x(i).toHaveAttribute(`aria-selected`,`true`),await x(r).toHaveAttribute(`aria-selected`,`false`),await x(e.getByRole(`tabpanel`,{name:`buttons.css`})).toBeVisible(),await x(n[`onUpdate:modelValue`]).toHaveBeenLastCalledWith(3)}},O={args:{files:[{id:1,label:`styles.css`}]},play:async({canvas:e,userEvent:t})=>{await x(e.getAllByRole(`tab`)).toHaveLength(1),await t.click(e.getByRole(`button`,{name:`Add stylesheet`}));let n=await e.findByRole(`textbox`,{name:`Rename stylesheet-2.css`});await x(n).toHaveFocus(),await t.keyboard(`layout{Enter}`),await x(e.getAllByRole(`tab`)).toHaveLength(2),await x(e.getByRole(`tab`,{name:`layout.css`})).toHaveAttribute(`aria-selected`,`true`)}},k={args:{editor:!0}},A={args:{files:T,narrow:!0},play:async({canvas:e,userEvent:t})=>{let n=e.getByRole(`tablist`,{name:`Stylesheets`}),r=e.getByRole(`tab`,{name:`tokens.css`}),i=e.getByRole(`tab`,{name:`overrides.css`}),a=e.getByRole(`button`,{name:`Add stylesheet`}),o=n.getBoundingClientRect(),s=a.getBoundingClientRect();await x(s.top).toBeLessThan(o.bottom),await x(s.bottom).toBeGreaterThan(o.top),await C(async()=>{await x(n.scrollWidth).toBeGreaterThan(n.clientWidth)}),r.focus(),await t.keyboard(`{End}`),await x(i).toHaveFocus(),await x(i).toHaveAttribute(`aria-selected`,`true`),await C(async()=>{let e=n.getBoundingClientRect(),t=i.getBoundingClientRect();await x(t.right).toBeLessThanOrEqual(e.right+1),await x(t.left).toBeGreaterThanOrEqual(e.left-1)}),await t.keyboard(`{Home}`),await x(r).toHaveFocus(),await C(async()=>{await x(n.scrollLeft).toBeLessThanOrEqual(1)})}},j={tags:[`!autodocs`],play:async({canvas:e,userEvent:t})=>{let n=e.getByRole(`tab`,{name:`tokens.css`}),r=e.getByRole(`tab`,{name:`global.css`}),i=e.getByRole(`tab`,{name:`buttons.css`});n.focus(),await t.keyboard(`{ArrowRight}`),await x(r).toHaveFocus(),await x(r).toHaveAttribute(`aria-selected`,`true`),await t.keyboard(`{End}`),await x(i).toHaveFocus(),await x(i).toHaveAttribute(`aria-selected`,`true`),await t.keyboard(`{ArrowRight}`),await x(n).toHaveFocus(),await t.keyboard(`{ArrowLeft}`),await x(i).toHaveFocus(),await t.keyboard(`{Home}`),await x(n).toHaveFocus(),await x(n).toHaveAttribute(`aria-selected`,`true`),await t.keyboard(`{Tab}`),await x(e.getByRole(`button`,{name:`Add stylesheet`})).toHaveFocus()}},M={tags:[`!autodocs`],args:{editor:!0},play:async({canvas:e,userEvent:t})=>{let n=e.getByRole(`button`,{name:`Add stylesheet`});await t.click(n),await x(await e.findByRole(`textbox`,{name:`Rename stylesheet-4.css`})).toHaveFocus(),await t.keyboard(`{Enter}`);let r=e.getByRole(`textbox`,{name:`stylesheet-4.css`});await t.click(r),await t.keyboard(`body`),await x(r).toHaveTextContent(`body`),await t.click(e.getByRole(`tab`,{name:`tokens.css`})),await x(e.getByRole(`textbox`,{name:`tokens.css`})).toHaveTextContent(`--color-primary`),await t.click(e.getByRole(`tab`,{name:`stylesheet-4.css`}));let i=e.getByRole(`textbox`,{name:`stylesheet-4.css`});await x(i).toBe(r),await x(i).toHaveTextContent(`body`)}},N={tags:[`!autodocs`],play:async({canvas:e,userEvent:t})=>{e.getByRole(`tab`,{name:`tokens.css`}).focus(),await t.keyboard(`{F2}`);let n=await e.findByRole(`textbox`,{name:`Rename tokens.css`});await x(n).toHaveFocus(),await x(n).toHaveValue(`tokens.css`),await x(n.selectionStart).toBe(0),await x(n.selectionEnd).toBe(6),await t.clear(n),await t.type(n,`variables.css`),await t.keyboard(`{Enter}`);let r=await e.findByRole(`tab`,{name:`variables.css`});await x(r).toHaveFocus(),await x(r).toHaveAttribute(`aria-selected`,`true`),await x(e.queryByRole(`tab`,{name:`tokens.css`})).not.toBeInTheDocument()}},P={tags:[`!autodocs`],play:async({canvas:e,userEvent:t})=>{let n=e.getByRole(`tab`,{name:`tokens.css`});await t.dblClick(n);let r=await e.findByRole(`textbox`,{name:`Rename tokens.css`});await t.clear(r),await t.type(r,`temporary.css`),await t.keyboard(`{Escape}`),await x(n).toHaveFocus(),await x(n).toHaveTextContent(`tokens.css`),await x(e.queryByRole(`textbox`,{name:`Rename tokens.css`})).not.toBeInTheDocument()}},F={tags:[`!autodocs`],play:async({canvas:e,userEvent:t})=>{await t.dblClick(e.getByRole(`tab`,{name:`tokens.css`}));let n=await e.findByRole(`textbox`,{name:`Rename tokens.css`});await t.clear(n),await t.keyboard(`{Enter}`),await x(e.getByRole(`alert`)).toHaveTextContent(`Enter a filename.`),await t.type(n,`global.css`),await t.keyboard(`{Enter}`),await x(e.getByRole(`alert`)).toHaveTextContent(`A file with this name already exists.`),await x(n).toHaveAttribute(`aria-invalid`,`true`),await x(n).toHaveFocus(),await t.clear(n),await t.type(n,`variables.scss`),await t.keyboard(`{Enter}`),await x(e.getByRole(`alert`)).toHaveTextContent(`Enter a valid CSS filename.`),await t.clear(n),await t.type(n,`variables.css`),await t.keyboard(`{Enter}`),await x(e.getByRole(`tab`,{name:`variables.css`})).toHaveFocus(),await x(e.queryByRole(`alert`)).not.toBeInTheDocument()}},I={tags:[`!autodocs`],play:async({canvas:e,userEvent:t})=>{await t.click(e.getByRole(`button`,{name:`Add stylesheet`})),await x(await e.findByRole(`textbox`,{name:`Rename stylesheet-4.css`})).toHaveFocus(),await t.keyboard(`{Escape}`),await x(e.getAllByRole(`tab`)).toHaveLength(4);let n=e.getByRole(`tab`,{name:`stylesheet-4.css`}).querySelector(`.ui-file-tabs__close`);if(!n)throw Error(`Missing close shortcut`);await t.click(n),await x(e.getAllByRole(`tab`)).toHaveLength(3),await x(e.queryByRole(`dialog`)).not.toBeInTheDocument();let r=e.getByRole(`tab`,{name:`buttons.css`});await x(r).toHaveAttribute(`aria-selected`,`true`),await x(r).toHaveFocus()}},L={tags:[`!autodocs`],play:async({canvas:e,userEvent:t})=>{let n=e.getByRole(`tab`,{name:`tokens.css`});n.focus(),await t.keyboard(`{Delete}`);let r=await e.findByRole(`dialog`,{name:`Remove tokens.css?`});await x(r).toBeVisible(),await x(e.getByRole(`button`,{name:`Cancel`})).toHaveFocus(),await x(r).toHaveTextContent(`Remove tokens.css?`),await t.click(e.getByRole(`button`,{name:`Cancel`})),await x(r).not.toBeVisible(),await x(n).toHaveFocus(),await x(e.getAllByRole(`tab`)).toHaveLength(3),await t.keyboard(`{Delete}`),await t.click(await e.findByRole(`button`,{name:`Remove file`})),await x(e.queryByRole(`tab`,{name:`tokens.css`})).not.toBeInTheDocument();let i=e.getByRole(`tab`,{name:`global.css`});await x(i).toHaveAttribute(`aria-selected`,`true`),await x(i).toHaveFocus()}},R={tags:[`!autodocs`],play:async({canvas:e,userEvent:t})=>{let n=e.getByRole(`tab`,{name:`buttons.css`}).querySelector(`.ui-file-tabs__close`);if(!n)throw Error(`Missing close shortcut for buttons.css`);await t.click(n),await t.click(await e.findByRole(`button`,{name:`Remove file`}));let r=e.getByRole(`tab`,{name:`tokens.css`});await x(r).toHaveAttribute(`aria-selected`,`true`),await x(r).toHaveFocus(),await x(e.getAllByRole(`tab`)).toHaveLength(2)}},z={args:{files:[{id:1,label:`styles.css`}]},play:async({canvas:e,userEvent:t})=>{let n=e.getByRole(`tab`,{name:`styles.css`});await x(e.queryByRole(`button`,{name:`Remove styles.css`})).not.toBeInTheDocument(),n.focus(),await t.keyboard(`{Delete}`),await x(e.getAllByRole(`tab`)).toHaveLength(1),await x(n.querySelector(`.ui-file-tabs__close`)).toBeNull(),await x(e.queryByRole(`button`,{name:`Rename styles.css`})).toBeNull(),await t.keyboard(`{F2}`),await x(await e.findByRole(`textbox`,{name:`Rename styles.css`})).toHaveFocus(),await t.keyboard(`{Escape}`)}},B={args:{files:[],modelValue:null,allowEmpty:!0,fill:!0}},V={args:{editor:!0,fill:!0}},H={tags:[`!autodocs`],args:{files:[{id:4,label:`styles.css`}],modelValue:4,allowEmpty:!0,fill:!0},play:async({canvas:e,userEvent:t})=>{e.getByRole(`tab`,{name:`styles.css`}).focus(),await t.keyboard(`{Delete}`),await x(e.queryByRole(`tablist`)).not.toBeInTheDocument(),await x(e.getByText(`No open files`)).toBeVisible(),await x(e.getByRole(`button`,{name:`Add stylesheet`})).toHaveFocus()}},U=[`Default`,`SingleFile`,`WithEditor`,`Overflow`,`KeyboardNavigation`,`EditorState`,`RenameFile`,`CancelRename`,`FilenameValidation`,`RemoveEmptyFile`,`ConfirmRemoval`,`RemoveInactiveFile`,`FinalStylesheet`,`Empty`,`FullHeight`,`CloseFinalTab`],D.parameters={...D.parameters,docs:{...D.parameters?.docs,source:{originalSource:`{
  play: async ({ canvas, userEvent, args }) => {
    const tokens = canvas.getByRole('tab', { name: 'tokens.css' })
    const buttons = canvas.getByRole('tab', { name: 'buttons.css' })

    await expect(tokens).toHaveAttribute('aria-selected', 'true')
    await expect(buttons).toHaveAttribute('aria-selected', 'false')

    await userEvent.click(buttons)

    await expect(buttons).toHaveAttribute('aria-selected', 'true')
    await expect(tokens).toHaveAttribute('aria-selected', 'false')

    await expect(canvas.getByRole('tabpanel', { name: 'buttons.css' })).toBeVisible()

    await expect(args['onUpdate:modelValue']).toHaveBeenLastCalledWith(3)
  },
}`,...D.parameters?.docs?.source}}},O.parameters={...O.parameters,docs:{...O.parameters?.docs,source:{originalSource:`{
  args: {
    files: [{ id: 1, label: 'styles.css' }],
  },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getAllByRole('tab')).toHaveLength(1)

    await userEvent.click(canvas.getByRole('button', { name: 'Add stylesheet' }))

    const input = await canvas.findByRole('textbox', {
      name: 'Rename stylesheet-2.css',
    })

    await expect(input).toHaveFocus()
    await userEvent.keyboard('layout{Enter}')

    await expect(canvas.getAllByRole('tab')).toHaveLength(2)

    await expect(canvas.getByRole('tab', { name: 'layout.css' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
  },
}`,...O.parameters?.docs?.source}}},k.parameters={...k.parameters,docs:{...k.parameters?.docs,source:{originalSource:`{
  args: {
    editor: true,
  },
}`,...k.parameters?.docs?.source}}},A.parameters={...A.parameters,docs:{...A.parameters?.docs,source:{originalSource:`{
  args: {
    files: overflowFiles,
    narrow: true,
  },
  play: async ({ canvas, userEvent }) => {
    const list = canvas.getByRole('tablist', { name: 'Stylesheets' })
    const first = canvas.getByRole('tab', { name: 'tokens.css' })
    const last = canvas.getByRole('tab', { name: 'overrides.css' })
    const add = canvas.getByRole('button', { name: 'Add stylesheet' })

    const bounds = list.getBoundingClientRect()
    const plus = add.getBoundingClientRect()

    await expect(plus.top).toBeLessThan(bounds.bottom)
    await expect(plus.bottom).toBeGreaterThan(bounds.top)

    await waitFor(async () => {
      await expect(list.scrollWidth).toBeGreaterThan(list.clientWidth)
    })

    first.focus()

    await userEvent.keyboard('{End}')

    await expect(last).toHaveFocus()
    await expect(last).toHaveAttribute('aria-selected', 'true')

    await waitFor(async () => {
      const listBounds = list.getBoundingClientRect()
      const tabBounds = last.getBoundingClientRect()

      await expect(tabBounds.right).toBeLessThanOrEqual(listBounds.right + 1)
      await expect(tabBounds.left).toBeGreaterThanOrEqual(listBounds.left - 1)
    })

    await userEvent.keyboard('{Home}')

    await expect(first).toHaveFocus()

    await waitFor(async () => {
      await expect(list.scrollLeft).toBeLessThanOrEqual(1)
    })
  },
}`,...A.parameters?.docs?.source}}},j.parameters={...j.parameters,docs:{...j.parameters?.docs,source:{originalSource:`{
  tags: ['!autodocs'],
  play: async ({ canvas, userEvent }) => {
    const first = canvas.getByRole('tab', { name: 'tokens.css' })
    const second = canvas.getByRole('tab', { name: 'global.css' })
    const last = canvas.getByRole('tab', { name: 'buttons.css' })

    first.focus()

    await userEvent.keyboard('{ArrowRight}')

    await expect(second).toHaveFocus()
    await expect(second).toHaveAttribute('aria-selected', 'true')

    await userEvent.keyboard('{End}')

    await expect(last).toHaveFocus()
    await expect(last).toHaveAttribute('aria-selected', 'true')

    await userEvent.keyboard('{ArrowRight}')

    await expect(first).toHaveFocus()

    await userEvent.keyboard('{ArrowLeft}')

    await expect(last).toHaveFocus()

    await userEvent.keyboard('{Home}')

    await expect(first).toHaveFocus()
    await expect(first).toHaveAttribute('aria-selected', 'true')

    await userEvent.keyboard('{Tab}')

    await expect(canvas.getByRole('button', { name: 'Add stylesheet' })).toHaveFocus()
  },
}`,...j.parameters?.docs?.source}}},M.parameters={...M.parameters,docs:{...M.parameters?.docs,source:{originalSource:`{
  tags: ['!autodocs'],
  args: {
    editor: true,
  },
  play: async ({ canvas, userEvent }) => {
    const add = canvas.getByRole('button', { name: 'Add stylesheet' })

    await userEvent.click(add)

    await expect(
      await canvas.findByRole('textbox', {
        name: 'Rename stylesheet-4.css',
      }),
    ).toHaveFocus()

    await userEvent.keyboard('{Enter}')

    const editor = canvas.getByRole('textbox', {
      name: 'stylesheet-4.css',
    })

    await userEvent.click(editor)
    await userEvent.keyboard('body')

    await expect(editor).toHaveTextContent('body')

    await userEvent.click(canvas.getByRole('tab', { name: 'tokens.css' }))

    await expect(canvas.getByRole('textbox', { name: 'tokens.css' })).toHaveTextContent(
      '--color-primary',
    )

    await userEvent.click(canvas.getByRole('tab', { name: 'stylesheet-4.css' }))

    const restored = canvas.getByRole('textbox', {
      name: 'stylesheet-4.css',
    })

    await expect(restored).toBe(editor)
    await expect(restored).toHaveTextContent('body')
  },
}`,...M.parameters?.docs?.source}}},N.parameters={...N.parameters,docs:{...N.parameters?.docs,source:{originalSource:`{
  tags: ['!autodocs'],
  play: async ({ canvas, userEvent }) => {
    const tab = canvas.getByRole('tab', { name: 'tokens.css' })

    tab.focus()

    await userEvent.keyboard('{F2}')

    const input = await canvas.findByRole<HTMLInputElement>('textbox', {
      name: 'Rename tokens.css',
    })

    await expect(input).toHaveFocus()
    await expect(input).toHaveValue('tokens.css')

    await expect(input.selectionStart).toBe(0)
    await expect(input.selectionEnd).toBe(6)

    await userEvent.clear(input)
    await userEvent.type(input, 'variables.css')
    await userEvent.keyboard('{Enter}')

    const renamed = await canvas.findByRole('tab', {
      name: 'variables.css',
    })

    await expect(renamed).toHaveFocus()
    await expect(renamed).toHaveAttribute('aria-selected', 'true')

    await expect(canvas.queryByRole('tab', { name: 'tokens.css' })).not.toBeInTheDocument()
  },
}`,...N.parameters?.docs?.source}}},P.parameters={...P.parameters,docs:{...P.parameters?.docs,source:{originalSource:`{
  tags: ['!autodocs'],
  play: async ({ canvas, userEvent }) => {
    const tab = canvas.getByRole('tab', { name: 'tokens.css' })

    await userEvent.dblClick(tab)

    const input = await canvas.findByRole('textbox', {
      name: 'Rename tokens.css',
    })

    await userEvent.clear(input)
    await userEvent.type(input, 'temporary.css')
    await userEvent.keyboard('{Escape}')

    await expect(tab).toHaveFocus()
    await expect(tab).toHaveTextContent('tokens.css')

    await expect(
      canvas.queryByRole('textbox', { name: 'Rename tokens.css' }),
    ).not.toBeInTheDocument()
  },
}`,...P.parameters?.docs?.source}}},F.parameters={...F.parameters,docs:{...F.parameters?.docs,source:{originalSource:`{
  tags: ['!autodocs'],
  play: async ({ canvas, userEvent }) => {
    await userEvent.dblClick(canvas.getByRole('tab', { name: 'tokens.css' }))

    const input = await canvas.findByRole('textbox', {
      name: 'Rename tokens.css',
    })

    await userEvent.clear(input)
    await userEvent.keyboard('{Enter}')

    await expect(canvas.getByRole('alert')).toHaveTextContent('Enter a filename.')

    await userEvent.type(input, 'global.css')
    await userEvent.keyboard('{Enter}')

    await expect(canvas.getByRole('alert')).toHaveTextContent(
      'A file with this name already exists.',
    )

    await expect(input).toHaveAttribute('aria-invalid', 'true')
    await expect(input).toHaveFocus()

    await userEvent.clear(input)
    await userEvent.type(input, 'variables.scss')
    await userEvent.keyboard('{Enter}')

    await expect(canvas.getByRole('alert')).toHaveTextContent('Enter a valid CSS filename.')

    await userEvent.clear(input)
    await userEvent.type(input, 'variables.css')

    await userEvent.keyboard('{Enter}')

    await expect(canvas.getByRole('tab', { name: 'variables.css' })).toHaveFocus()

    await expect(canvas.queryByRole('alert')).not.toBeInTheDocument()
  },
}`,...F.parameters?.docs?.source}}},I.parameters={...I.parameters,docs:{...I.parameters?.docs,source:{originalSource:`{
  tags: ['!autodocs'],
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Add stylesheet' }))

    await expect(
      await canvas.findByRole('textbox', {
        name: 'Rename stylesheet-4.css',
      }),
    ).toHaveFocus()

    await userEvent.keyboard('{Escape}')

    await expect(canvas.getAllByRole('tab')).toHaveLength(4)

    const tab = canvas.getByRole('tab', {
      name: 'stylesheet-4.css',
    })

    const close = tab.querySelector<HTMLElement>('.ui-file-tabs__close')

    if (!close) {
      throw new Error('Missing close shortcut')
    }

    await userEvent.click(close)

    await expect(canvas.getAllByRole('tab')).toHaveLength(3)
    await expect(canvas.queryByRole('dialog')).not.toBeInTheDocument()

    const previous = canvas.getByRole('tab', {
      name: 'buttons.css',
    })

    await expect(previous).toHaveAttribute('aria-selected', 'true')
    await expect(previous).toHaveFocus()
  },
}`,...I.parameters?.docs?.source}}},L.parameters={...L.parameters,docs:{...L.parameters?.docs,source:{originalSource:`{
  tags: ['!autodocs'],
  play: async ({ canvas, userEvent }) => {
    const tab = canvas.getByRole('tab', { name: 'tokens.css' })

    tab.focus()

    await userEvent.keyboard('{Delete}')

    const dialog = await canvas.findByRole('dialog', {
      name: 'Remove tokens.css?',
    })

    await expect(dialog).toBeVisible()
    await expect(canvas.getByRole('button', { name: 'Cancel' })).toHaveFocus()
    await expect(dialog).toHaveTextContent('Remove tokens.css?')

    await userEvent.click(canvas.getByRole('button', { name: 'Cancel' }))

    await expect(dialog).not.toBeVisible()
    await expect(tab).toHaveFocus()
    await expect(canvas.getAllByRole('tab')).toHaveLength(3)

    await userEvent.keyboard('{Delete}')

    await userEvent.click(await canvas.findByRole('button', { name: 'Remove file' }))

    await expect(canvas.queryByRole('tab', { name: 'tokens.css' })).not.toBeInTheDocument()

    const next = canvas.getByRole('tab', { name: 'global.css' })

    await expect(next).toHaveAttribute('aria-selected', 'true')
    await expect(next).toHaveFocus()
  },
}`,...L.parameters?.docs?.source}}},R.parameters={...R.parameters,docs:{...R.parameters?.docs,source:{originalSource:`{
  tags: ['!autodocs'],
  play: async ({ canvas, userEvent }) => {
    const inactive = canvas.getByRole('tab', { name: 'buttons.css' })
    const shortcut = inactive.querySelector<HTMLElement>('.ui-file-tabs__close')

    if (!shortcut) {
      throw new Error('Missing close shortcut for buttons.css')
    }

    await userEvent.click(shortcut)

    await userEvent.click(await canvas.findByRole('button', { name: 'Remove file' }))

    const active = canvas.getByRole('tab', { name: 'tokens.css' })

    await expect(active).toHaveAttribute('aria-selected', 'true')
    await expect(active).toHaveFocus()
    await expect(canvas.getAllByRole('tab')).toHaveLength(2)
  },
}`,...R.parameters?.docs?.source}}},z.parameters={...z.parameters,docs:{...z.parameters?.docs,source:{originalSource:`{
  args: {
    files: [{ id: 1, label: 'styles.css' }],
  },
  play: async ({ canvas, userEvent }) => {
    const tab = canvas.getByRole('tab', { name: 'styles.css' })

    await expect(
      canvas.queryByRole('button', { name: 'Remove styles.css' }),
    ).not.toBeInTheDocument()

    tab.focus()

    await userEvent.keyboard('{Delete}')

    await expect(canvas.getAllByRole('tab')).toHaveLength(1)

    await expect(tab.querySelector('.ui-file-tabs__close')).toBeNull()

    await expect(canvas.queryByRole('button', { name: 'Rename styles.css' })).toBeNull()

    await userEvent.keyboard('{F2}')

    await expect(
      await canvas.findByRole('textbox', {
        name: 'Rename styles.css',
      }),
    ).toHaveFocus()

    await userEvent.keyboard('{Escape}')
  },
}`,...z.parameters?.docs?.source}}},B.parameters={...B.parameters,docs:{...B.parameters?.docs,source:{originalSource:`{
  args: {
    files: [],
    modelValue: null,
    allowEmpty: true,
    fill: true,
  },
}`,...B.parameters?.docs?.source}}},V.parameters={...V.parameters,docs:{...V.parameters?.docs,source:{originalSource:`{
  args: {
    editor: true,
    fill: true,
  },
}`,...V.parameters?.docs?.source}}},H.parameters={...H.parameters,docs:{...H.parameters?.docs,source:{originalSource:`{
  tags: ['!autodocs'],
  args: {
    files: [{ id: 4, label: 'styles.css' }],
    modelValue: 4,
    allowEmpty: true,
    fill: true,
  },
  play: async ({ canvas, userEvent }) => {
    const tab = canvas.getByRole('tab', { name: 'styles.css' })

    tab.focus()
    await userEvent.keyboard('{Delete}')

    await expect(canvas.queryByRole('tablist')).not.toBeInTheDocument()
    await expect(canvas.getByText('No open files')).toBeVisible()
    await expect(canvas.getByRole('button', { name: 'Add stylesheet' })).toHaveFocus()
  },
}`,...H.parameters?.docs?.source}}}})))()}W();export{P as CancelRename,H as CloseFinalTab,L as ConfirmRemoval,D as Default,M as EditorState,B as Empty,F as FilenameValidation,z as FinalStylesheet,V as FullHeight,j as KeyboardNavigation,A as Overflow,I as RemoveEmptyFile,R as RemoveInactiveFile,N as RenameFile,O as SingleFile,k as WithEditor,U as __namedExportsOrder,E as default};