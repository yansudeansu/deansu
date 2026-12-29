import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{B as t,F as n,G as r,J as i,Ot as a,Q as o,St as s,U as c,W as ee,Z as l,_t as u,at as d,ct as te,dt as f,it as p,kt as m,ot as ne,pt as re,q as h,tt as g,ut as ie,xt as ae,yt as oe}from"./iframe-BXsZcH7b.js";import{n as _,t as v}from"./_plugin-vue_export-helper-BeaddzQ0.js";import{n as y,t as b}from"./UiButton-DifzWuul.js";import{n as x,t as se}from"./UiIcon-BbadEOdf.js";import{n as S,t as C}from"./UiIconButton-B_KJJ9Q4.js";import{n as w,t as T}from"./UiDialog-feiT_wsq.js";import{n as E,t as D}from"./UiCodeEditor-BRIH-Opf.js";var ce,le,O,k,ue,A,de,et,tt,j;function M(){return(M=e((()=>{n(),x(),ce={class:`ui-file-tabs`},le={class:`ui-file-tabs__header`},O=[`role`,`aria-label`],k=[`aria-label`,`aria-invalid`,`aria-describedby`],ue=[`id`,`role`,`aria-selected`,`aria-controls`,`tabindex`,`aria-keyshortcuts`,`onClick`,`onDblclick`,`onKeydown`],A={key:0,class:`ui-file-tabs__close`,"aria-hidden":`true`},de={key:0,class:`ui-file-tabs__actions`},et=[`id`],tt=[`id`,`role`,`aria-label`,`aria-labelledby`,`hidden`],j=o({__name:`UiFileTabs`,props:{modelValue:{},files:{},label:{},validateRename:{type:Function}},emits:[`update:modelValue`,`rename`,`commit-rename`,`close`],setup(e,{expose:n,emit:a}){let o=e,m=a,_=te(),v=ie(`tabList`);function y(){return v.value?.querySelector(`input`)}let b=u(null),x=u(``),S=u(``),C=ee(()=>o.files.find(e=>e.id===b.value));function w(e){return`${_}-tab-${e}`}function T(e){return`${_}-panel-${e}`}function E(e){return Array.from(v.value?.querySelectorAll(`[role="tab"]`)??[]).find(t=>t.id===w(e))}function D(e){let t=b.value===e?y():E(e),n=v.value;if(!t||!n)return;let r=t.getBoundingClientRect(),i=n.getBoundingClientRect();r.left<i.left?n.scrollLeft+=r.left-i.left:r.right>i.right&&(n.scrollLeft+=r.right-i.right)}function j(e){e!==o.modelValue&&m(`update:modelValue`,e)}function M(e){E(e)?.focus({preventScroll:!0}),D(e)}function N(e){e.renamable&&(m(`rename`,e.id),b.value=e.id,x.value=e.label,S.value=``,g(()=>{let t=y();if(!t||b.value!==e.id)return;let n=e.label.lastIndexOf(`.`);D(e.id),t.focus({preventScroll:!0}),t.setSelectionRange(0,n>0?n:e.label.length)}))}function P(){b.value=null,x.value=``,S.value=``}function F(){P(),g(()=>{M(o.modelValue)})}function I(){let e=C.value;if(!e?.renamable)return;let t=x.value;if(t===e.label){F();return}if(!t.trim()){S.value=`Enter a filename.`,y()?.focus();return}let n=o.validateRename?.(e.id,t);n?(S.value=n,y()?.focus()):(m(`commit-rename`,e.id,t),F())}function L(e){e.isComposing||(e.key===`Enter`?(e.preventDefault(),I()):e.key===`Escape`&&(e.preventDefault(),F()))}function R(e){e.closable&&m(`close`,e.id)}function z(e){return e.target instanceof Element&&e.target.closest(`.ui-file-tabs__close`)!==null}function B(e,t){if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;let n=o.files[t];if(!n)return;if(e.key===`F2`&&n.renamable){e.preventDefault(),e.repeat||N(n);return}if(e.key===`Delete`&&n.closable){e.preventDefault(),e.repeat||R(n);return}let r=o.files.length,i;switch(e.key){case`ArrowRight`:i=(t+1)%r;break;case`ArrowLeft`:i=(t-1+r)%r;break;case`Home`:i=0;break;case`End`:i=r-1;break;default:return}let a=o.files[i];a&&(e.preventDefault(),j(a.id),M(a.id))}return f(()=>o.modelValue,async e=>{b.value!==null&&b.value!==e&&(b.value=null,x.value=``,S.value=``),await g(),D(e)},{immediate:!0}),f(C,e=>{b.value!==null&&!e?.renamable&&F()}),n({focusFile:M,requestRename:N}),(n,a)=>(p(),i(`div`,ce,[r(`div`,le,[r(`div`,{ref_key:`tabList`,ref:v,class:`ui-file-tabs__list`,role:C.value?`group`:`tablist`,"aria-label":e.label},[(p(!0),i(c,null,d(e.files,(n,o)=>(p(),i(`div`,{key:n.id,class:ae([`ui-file-tabs__item`,{"ui-file-tabs__item--selected":n.id===e.modelValue}]),role:`none`},[b.value===n.id?re((p(),i(`input`,{key:0,"onUpdate:modelValue":a[0]||=e=>x.value=e,type:`text`,class:`ui-file-tabs__filename`,"aria-label":`Rename `+n.label,"aria-invalid":S.value?`true`:void 0,"aria-describedby":S.value?oe(_)+`-error`:void 0,autocomplete:`off`,spellcheck:`false`,onInput:a[1]||=e=>S.value=``,onKeydown:L,onBlur:P},null,40,k)),[[t,x.value]]):h(``,!0),r(`button`,{id:w(n.id),class:ae([{"ui-file-tabs__tab--editing":b.value===n.id},`ui-file-tabs__tab`]),type:`button`,role:C.value?void 0:`tab`,"aria-selected":C.value?void 0:n.id===e.modelValue,"aria-controls":T(n.id),tabindex:n.id===e.modelValue?0:-1,"aria-keyshortcuts":[n.renamable&&`F2`,n.closable&&`Delete`].filter(Boolean).join(` `)||void 0,onClick:e=>function(e,t){z(e)?R(t):j(t.id)}(e,n),onDblclick:e=>!z(e)&&N(n),onKeydown:e=>B(e,o)},[r(`span`,null,s(n.label),1),n.closable?(p(),i(`span`,A,[l(se,{name:`close`,size:`sm`})])):h(``,!0)],42,ue)],2))),128))],8,O),n.$slots.actions?(p(),i(`div`,de,[ne(n.$slots,`actions`,{},void 0,!0)])):h(``,!0)]),S.value?(p(),i(`p`,{key:0,id:oe(_)+`-error`,class:`ui-file-tabs__error`,role:`alert`},s(S.value),9,et)):h(``,!0),(p(!0),i(c,null,d(e.files,t=>(p(),i(`div`,{id:T(t.id),key:t.id,class:`ui-file-tabs__panel`,role:C.value?`region`:`tabpanel`,"aria-label":C.value?t.label:void 0,"aria-labelledby":C.value?void 0:w(t.id),hidden:t.id!==e.modelValue},[ne(n.$slots,`default`,{file:t,active:t.id===e.modelValue},void 0,!0)],8,tt))),128))]))}})})))()}var N;function P(){return(P=e((()=>{M(),_(),N=v(j,[[`__scopeId`,`data-v-c78169e1`]])})))()}var F,I,L,R,z,B,V,H,U,W,G,K,q,J,Y,X,Z,Q,$,nt;function rt(){return(rt=e((()=>{a(),y(),w(),P(),S(),E(),n(),m(),{expect:F,fn:I,waitFor:L}=__STORYBOOK_MODULE_TEST__,R=[{id:1,label:`tokens.css`},{id:2,label:`global.css`},{id:3,label:`buttons.css`}],z=[...R,{id:4,label:`layout.css`},{id:5,label:`typography.css`},{id:6,label:`forms.css`},{id:7,label:`utilities.css`},{id:8,label:`overrides.css`}],B={title:`Molecules/File Tabs`,component:N,parameters:{layout:`padded`,docs:{description:{component:`Accessible file tabs with keyboard navigation, horizontal scrolling and persistent panels. File contents and management actions are supplied through slots.`}}},args:{modelValue:1,files:R,label:`Stylesheets`,editor:!1,narrow:!1,"onUpdate:modelValue":I(),onRename:I()},argTypes:{modelValue:{control:`number`,description:`Identity of the selected file.`},files:{control:`object`,description:`Ordered files with stable identities and display labels.`},label:{control:`text`,description:`Accessible name of the tab list.`},editor:{control:`boolean`,description:`Render a code editor inside each file panel.`,table:{category:`Story`}},narrow:{control:`boolean`,description:`Constrain the available width to demonstrate overflow.`,table:{category:`Story`}},"onUpdate:modelValue":{control:!1},onRename:{control:!1}},render:e=>({components:{UiButton:b,UiDialog:T,UiFileTabs:N,UiIconButton:C,UiCodeEditor:D},setup(){let t=u(e.modelValue),n=u([...e.files]),r=u({1:`:root {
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
}`}),i=ie(`tabs`),a=u(null),o=Math.max(0,...e.files.map(e=>e.id))+1,s=ee(()=>n.value.map(e=>({...e,closable:n.value.length>1,renamable:!0})));function c(e,t){if(!/^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*\.css$/.test(t))return`Enter a valid CSS filename.`;if(n.value.some(n=>n.id!==e&&n.label.toLowerCase()===t.toLowerCase()))return`A file with this name already exists.`}function l(e){let a=n.value,o=a.findIndex(t=>t.id===e);if(o===-1||a.length<=1)return;let s=a.filter(t=>t.id!==e),c=s[o]??s[o-1];c&&(n.value=s,Reflect.deleteProperty(r.value,e),t.value===e&&d(c.id),g(()=>{i.value?.focusFile(t.value)}))}f(()=>e.modelValue,e=>{t.value=e}),f(()=>e.files,e=>{n.value=[...e],o=Math.max(o,...e.map(e=>e.id+1)),e.some(e=>e.id===t.value)||(t.value=e[0]?.id??0)});function d(n){t.value=n,e[`onUpdate:modelValue`]?.(n)}return{args:e,displayFiles:s,documents:r,selection:t,selectFile:d,addFile:function(){let e=o;for(o+=1;c(e,`stylesheet-${e}.css`);)e=o,o+=1;let t={id:e,label:`stylesheet-${e}.css`};r.value[e]=``,n.value=[...n.value,t],d(e),g(()=>{let t=s.value.find(t=>t.id===e);t&&i.value?.requestRename(t)})},renameFile:function(t){e.onRename?.(t)},validateRename:c,commitRename:function(e,t){c(e,t)||(n.value=n.value.map(n=>n.id===e?{...n,label:t}:n))},requestClose:function(e){let t=n.value.find(t=>t.id===e);!t||n.value.length<=1||(r.value[e]?a.value=t:l(e))},pendingRemoval:a,cancelRemoval:function(){a.value=null,g(()=>{i.value?.focusFile(t.value)})},confirmRemoval:function(){let e=a.value;a.value=null,e&&l(e.id)}}},template:`
      <div
        class="file-tabs-story"
        :class="{ 'file-tabs-story--narrow': args.narrow }"
      >
        <ui-file-tabs
          ref="tabs"
          :model-value="selection"
          :files="displayFiles"
          :label="args.label"
          :validate-rename="validateRename"
          @update:model-value="selectFile"
          @rename="renameFile"
          @commit-rename="commitRename"
          @close="requestClose"
        >
          <template #actions>
            <ui-icon-button
              icon="plus"
              label="Add stylesheet"
              size="sm"
              @click="addFile"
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
    `})},V={play:async({canvas:e,userEvent:t,args:n})=>{let r=e.getByRole(`tab`,{name:`tokens.css`}),i=e.getByRole(`tab`,{name:`buttons.css`});await F(r).toHaveAttribute(`aria-selected`,`true`),await F(i).toHaveAttribute(`aria-selected`,`false`),await t.click(i),await F(i).toHaveAttribute(`aria-selected`,`true`),await F(r).toHaveAttribute(`aria-selected`,`false`),await F(e.getByRole(`tabpanel`,{name:`buttons.css`})).toBeVisible(),await F(n[`onUpdate:modelValue`]).toHaveBeenLastCalledWith(3)}},H={args:{files:[{id:1,label:`styles.css`}]},play:async({canvas:e,userEvent:t})=>{await F(e.getAllByRole(`tab`)).toHaveLength(1),await t.click(e.getByRole(`button`,{name:`Add stylesheet`}));let n=await e.findByRole(`textbox`,{name:`Rename stylesheet-2.css`});await F(n).toHaveFocus(),await t.keyboard(`layout{Enter}`),await F(e.getAllByRole(`tab`)).toHaveLength(2),await F(e.getByRole(`tab`,{name:`layout.css`})).toHaveAttribute(`aria-selected`,`true`)}},U={args:{editor:!0}},W={args:{files:z,narrow:!0},play:async({canvas:e,userEvent:t})=>{let n=e.getByRole(`tablist`,{name:`Stylesheets`}),r=e.getByRole(`tab`,{name:`tokens.css`}),i=e.getByRole(`tab`,{name:`overrides.css`}),a=e.getByRole(`button`,{name:`Add stylesheet`}),o=n.getBoundingClientRect(),s=a.getBoundingClientRect();await F(s.top).toBeLessThan(o.bottom),await F(s.bottom).toBeGreaterThan(o.top),await L(async()=>{await F(n.scrollWidth).toBeGreaterThan(n.clientWidth)}),r.focus(),await t.keyboard(`{End}`),await F(i).toHaveFocus(),await F(i).toHaveAttribute(`aria-selected`,`true`),await L(async()=>{let e=n.getBoundingClientRect(),t=i.getBoundingClientRect();await F(t.right).toBeLessThanOrEqual(e.right+1),await F(t.left).toBeGreaterThanOrEqual(e.left-1)}),await t.keyboard(`{Home}`),await F(r).toHaveFocus(),await L(async()=>{await F(n.scrollLeft).toBeLessThanOrEqual(1)})}},G={tags:[`!autodocs`],play:async({canvas:e,userEvent:t})=>{let n=e.getByRole(`tab`,{name:`tokens.css`}),r=e.getByRole(`tab`,{name:`global.css`}),i=e.getByRole(`tab`,{name:`buttons.css`});n.focus(),await t.keyboard(`{ArrowRight}`),await F(r).toHaveFocus(),await F(r).toHaveAttribute(`aria-selected`,`true`),await t.keyboard(`{End}`),await F(i).toHaveFocus(),await F(i).toHaveAttribute(`aria-selected`,`true`),await t.keyboard(`{ArrowRight}`),await F(n).toHaveFocus(),await t.keyboard(`{ArrowLeft}`),await F(i).toHaveFocus(),await t.keyboard(`{Home}`),await F(n).toHaveFocus(),await F(n).toHaveAttribute(`aria-selected`,`true`),await t.keyboard(`{Tab}`),await F(e.getByRole(`button`,{name:`Add stylesheet`})).toHaveFocus()}},K={tags:[`!autodocs`],args:{editor:!0},play:async({canvas:e,userEvent:t})=>{let n=e.getByRole(`button`,{name:`Add stylesheet`});await t.click(n),await F(await e.findByRole(`textbox`,{name:`Rename stylesheet-4.css`})).toHaveFocus(),await t.keyboard(`{Enter}`);let r=e.getByRole(`textbox`,{name:`stylesheet-4.css`});await t.click(r),await t.keyboard(`body`),await F(r).toHaveTextContent(`body`),await t.click(e.getByRole(`tab`,{name:`tokens.css`})),await F(e.getByRole(`textbox`,{name:`tokens.css`})).toHaveTextContent(`--color-primary`),await t.click(e.getByRole(`tab`,{name:`stylesheet-4.css`}));let i=e.getByRole(`textbox`,{name:`stylesheet-4.css`});await F(i).toBe(r),await F(i).toHaveTextContent(`body`)}},q={tags:[`!autodocs`],play:async({canvas:e,userEvent:t})=>{e.getByRole(`tab`,{name:`tokens.css`}).focus(),await t.keyboard(`{F2}`);let n=await e.findByRole(`textbox`,{name:`Rename tokens.css`});await F(n).toHaveFocus(),await F(n).toHaveValue(`tokens.css`),await F(n.selectionStart).toBe(0),await F(n.selectionEnd).toBe(6),await t.clear(n),await t.type(n,`variables.css`),await t.keyboard(`{Enter}`);let r=await e.findByRole(`tab`,{name:`variables.css`});await F(r).toHaveFocus(),await F(r).toHaveAttribute(`aria-selected`,`true`),await F(e.queryByRole(`tab`,{name:`tokens.css`})).not.toBeInTheDocument()}},J={tags:[`!autodocs`],play:async({canvas:e,userEvent:t})=>{let n=e.getByRole(`tab`,{name:`tokens.css`});await t.dblClick(n);let r=await e.findByRole(`textbox`,{name:`Rename tokens.css`});await t.clear(r),await t.type(r,`temporary.css`),await t.keyboard(`{Escape}`),await F(n).toHaveFocus(),await F(n).toHaveTextContent(`tokens.css`),await F(e.queryByRole(`textbox`,{name:`Rename tokens.css`})).not.toBeInTheDocument()}},Y={tags:[`!autodocs`],play:async({canvas:e,userEvent:t})=>{await t.dblClick(e.getByRole(`tab`,{name:`tokens.css`}));let n=await e.findByRole(`textbox`,{name:`Rename tokens.css`});await t.clear(n),await t.keyboard(`{Enter}`),await F(e.getByRole(`alert`)).toHaveTextContent(`Enter a filename.`),await t.type(n,`global.css`),await t.keyboard(`{Enter}`),await F(e.getByRole(`alert`)).toHaveTextContent(`A file with this name already exists.`),await F(n).toHaveAttribute(`aria-invalid`,`true`),await F(n).toHaveFocus(),await t.clear(n),await t.type(n,`variables.scss`),await t.keyboard(`{Enter}`),await F(e.getByRole(`alert`)).toHaveTextContent(`Enter a valid CSS filename.`),await t.clear(n),await t.type(n,`variables.css`),await t.keyboard(`{Enter}`),await F(e.getByRole(`tab`,{name:`variables.css`})).toHaveFocus(),await F(e.queryByRole(`alert`)).not.toBeInTheDocument()}},X={tags:[`!autodocs`],play:async({canvas:e,userEvent:t})=>{await t.click(e.getByRole(`button`,{name:`Add stylesheet`})),await F(await e.findByRole(`textbox`,{name:`Rename stylesheet-4.css`})).toHaveFocus(),await t.keyboard(`{Escape}`),await F(e.getAllByRole(`tab`)).toHaveLength(4);let n=e.getByRole(`tab`,{name:`stylesheet-4.css`}).querySelector(`.ui-file-tabs__close`);if(!n)throw Error(`Missing close shortcut`);await t.click(n),await F(e.getAllByRole(`tab`)).toHaveLength(3),await F(e.queryByRole(`dialog`)).not.toBeInTheDocument();let r=e.getByRole(`tab`,{name:`buttons.css`});await F(r).toHaveAttribute(`aria-selected`,`true`),await F(r).toHaveFocus()}},Z={tags:[`!autodocs`],play:async({canvas:e,userEvent:t})=>{let n=e.getByRole(`tab`,{name:`tokens.css`});n.focus(),await t.keyboard(`{Delete}`);let r=await e.findByRole(`dialog`,{name:`Remove tokens.css?`});await F(r).toBeVisible(),await F(e.getByRole(`button`,{name:`Cancel`})).toHaveFocus(),await F(r).toHaveTextContent(`Remove tokens.css?`),await t.click(e.getByRole(`button`,{name:`Cancel`})),await F(r).not.toBeVisible(),await F(n).toHaveFocus(),await F(e.getAllByRole(`tab`)).toHaveLength(3),await t.keyboard(`{Delete}`),await t.click(await e.findByRole(`button`,{name:`Remove file`})),await F(e.queryByRole(`tab`,{name:`tokens.css`})).not.toBeInTheDocument();let i=e.getByRole(`tab`,{name:`global.css`});await F(i).toHaveAttribute(`aria-selected`,`true`),await F(i).toHaveFocus()}},Q={tags:[`!autodocs`],play:async({canvas:e,userEvent:t})=>{let n=e.getByRole(`tab`,{name:`buttons.css`}).querySelector(`.ui-file-tabs__close`);if(!n)throw Error(`Missing close shortcut for buttons.css`);await t.click(n),await t.click(await e.findByRole(`button`,{name:`Remove file`}));let r=e.getByRole(`tab`,{name:`tokens.css`});await F(r).toHaveAttribute(`aria-selected`,`true`),await F(r).toHaveFocus(),await F(e.getAllByRole(`tab`)).toHaveLength(2)}},$={args:{files:[{id:1,label:`styles.css`}]},play:async({canvas:e,userEvent:t})=>{let n=e.getByRole(`tab`,{name:`styles.css`});await F(e.queryByRole(`button`,{name:`Remove styles.css`})).not.toBeInTheDocument(),n.focus(),await t.keyboard(`{Delete}`),await F(e.getAllByRole(`tab`)).toHaveLength(1),await F(n.querySelector(`.ui-file-tabs__close`)).toBeNull(),await F(e.queryByRole(`button`,{name:`Rename styles.css`})).toBeNull(),await t.keyboard(`{F2}`),await F(await e.findByRole(`textbox`,{name:`Rename styles.css`})).toHaveFocus(),await t.keyboard(`{Escape}`)}},nt=[`Default`,`SingleFile`,`WithEditor`,`Overflow`,`KeyboardNavigation`,`EditorState`,`RenameFile`,`CancelRename`,`FilenameValidation`,`RemoveEmptyFile`,`ConfirmRemoval`,`RemoveInactiveFile`,`FinalStylesheet`],V.parameters={...V.parameters,docs:{...V.parameters?.docs,source:{originalSource:`{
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
}`,...V.parameters?.docs?.source}}},H.parameters={...H.parameters,docs:{...H.parameters?.docs,source:{originalSource:`{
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
}`,...H.parameters?.docs?.source}}},U.parameters={...U.parameters,docs:{...U.parameters?.docs,source:{originalSource:`{
  args: {
    editor: true,
  },
}`,...U.parameters?.docs?.source}}},W.parameters={...W.parameters,docs:{...W.parameters?.docs,source:{originalSource:`{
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
}`,...W.parameters?.docs?.source}}},G.parameters={...G.parameters,docs:{...G.parameters?.docs,source:{originalSource:`{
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
}`,...G.parameters?.docs?.source}}},K.parameters={...K.parameters,docs:{...K.parameters?.docs,source:{originalSource:`{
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
}`,...K.parameters?.docs?.source}}},q.parameters={...q.parameters,docs:{...q.parameters?.docs,source:{originalSource:`{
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
}`,...q.parameters?.docs?.source}}},J.parameters={...J.parameters,docs:{...J.parameters?.docs,source:{originalSource:`{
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
}`,...J.parameters?.docs?.source}}},Y.parameters={...Y.parameters,docs:{...Y.parameters?.docs,source:{originalSource:`{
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
}`,...Y.parameters?.docs?.source}}},X.parameters={...X.parameters,docs:{...X.parameters?.docs,source:{originalSource:`{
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
}`,...X.parameters?.docs?.source}}},Z.parameters={...Z.parameters,docs:{...Z.parameters?.docs,source:{originalSource:`{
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
}`,...Z.parameters?.docs?.source}}},Q.parameters={...Q.parameters,docs:{...Q.parameters?.docs,source:{originalSource:`{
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
}`,...Q.parameters?.docs?.source}}},$.parameters={...$.parameters,docs:{...$.parameters?.docs,source:{originalSource:`{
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
}`,...$.parameters?.docs?.source}}}})))()}rt();export{J as CancelRename,Z as ConfirmRemoval,V as Default,K as EditorState,Y as FilenameValidation,$ as FinalStylesheet,G as KeyboardNavigation,W as Overflow,X as RemoveEmptyFile,Q as RemoveInactiveFile,q as RenameFile,H as SingleFile,U as WithEditor,nt as __namedExportsOrder,B as default};