import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{F as t,Mt as n,W as r,ft as i,jt as a,nt as o,yt as s}from"./iframe-DSKNY26s.js";import{n as c,t as l}from"./UiButton-DMp6c3eg.js";import{n as u,t as d}from"./UiSourceEditor-SyglCqsR.js";var f,p,m,h,g,_,v,y,b;function x(){return(x=e((()=>{a(),c(),u(),t(),n(),{expect:f}=__STORYBOOK_MODULE_TEST__,p=[{id:1,label:`App.vue`,language:`vue`,content:`<script setup lang="ts">
import Card from './Card.vue'
<\/script>

<template>
  <Card title="Welcome" />
</template>`},{id:2,label:`Card.vue`,language:`vue`,content:`<script setup lang="ts">
defineProps<{ title: string }>()
<\/script>

<template>
  <article class="card">
    <h2>{{ title }}</h2>
  </article>
</template>

<style scoped>
.card {
  padding: 1rem;
}
</style>`},{id:3,label:`theme.ts`,language:`typescript`,content:`export const theme = {
  spacing: '1rem',
  radius: '8px',
} as const`},{id:4,label:`global.css`,language:`css`,content:`:root {
  --card-spacing: 1rem;
}

.card {
  padding: var(--card-spacing);
}`}],m={title:`Organisms/Source Editor`,component:d,parameters:{layout:`padded`},args:{heading:`Source editor`,level:2,files:p,modelValue:1,readOnly:!1,wrap:!1},render:e=>({components:{UiSourceEditor:d,UiButton:l},setup(){let t=s(e.files.length?[...e.files]:[...p]),n=s(e.files.map(e=>e.id)),a=s(e.modelValue),c=i(`editor`),l=i(`actions`);return{args:e,files:r(()=>n.value.flatMap(e=>t.value.filter(t=>t.id===e))),selection:a,selectFile:function(e){a.value=e},updateContent:function(e,n){t.value=t.value.map(t=>t.id===e?{...t,content:n}:t)},closeFile:function(e){let t=n.value.indexOf(e);t!==-1&&(n.value=n.value.filter(t=>t!==e),a.value===e&&(a.value=n.value[t]??n.value[t-1]??null),o(()=>{a.value===null?l.value?.querySelector(`button`)?.focus():c.value?.focusFile(a.value)}))},openExample:function(){n.value=t.value.map(e=>e.id),a.value=n.value[0]??null},navigateToSource:async function(){n.value.includes(2)||(n.value=[...n.value,2]),a.value=2,await o();let e=t.value.find(e=>e.id===2)?.content.indexOf(`class="card"`)??-1;e>=0&&c.value?.selectRange(2,e,e+12)}}},template:`
      <div class="source-editor-story">
        <ui-source-editor
          ref="editor"
          :files="files"
          :model-value="selection"
          :heading="args.heading"
          :level="args.level"
          :read-only="args.readOnly ?? false"
          :wrap="args.wrap ?? false"
          @update:model-value="selectFile"
          @update:content="updateContent"
          @close="closeFile"
        >
          <template #actions>
            <div ref="actions" class="source-editor-story__actions">
              <ui-button size="sm" variant="ghost" @click="openExample">
                Open files
              </ui-button>
              <ui-button size="sm" variant="ghost" @click="navigateToSource">
                Go to source
              </ui-button>
            </div>
          </template>

          <template #empty-actions>
            <ui-button size="sm" variant="outline" @click="openExample">
              Load example
            </ui-button>
          </template>
        </ui-source-editor>
      </div>
    `})},h={},g={args:{files:[],modelValue:null}},_={args:{readOnly:!0}},v={tags:[`!autodocs`],play:async({canvas:e,userEvent:t})=>{await t.click(e.getByRole(`button`,{name:`Go to source`})),await f(e.getByRole(`tab`,{name:`Card.vue`})).toHaveAttribute(`aria-selected`,`true`),await f(e.getByRole(`textbox`,{name:`Card.vue`})).toHaveFocus()}},y={tags:[`!autodocs`],play:async({canvas:e,userEvent:t})=>{e.getByRole(`tab`,{name:`App.vue`}).focus(),await t.keyboard(`{Delete}`),await f(e.queryByRole(`tab`,{name:`App.vue`})).toBeNull(),await t.click(e.getByRole(`button`,{name:`Open files`})),await f(e.getByRole(`textbox`,{name:`App.vue`})).toHaveTextContent(`import Card`)}},b=[`Default`,`Empty`,`ReadOnly`,`SourceNavigation`,`ReopenFile`],h.parameters={...h.parameters,docs:{...h.parameters?.docs,source:{originalSource:`{}`,...h.parameters?.docs?.source}}},g.parameters={...g.parameters,docs:{...g.parameters?.docs,source:{originalSource:`{
  args: {
    files: [],
    modelValue: null,
  },
}`,...g.parameters?.docs?.source}}},_.parameters={..._.parameters,docs:{..._.parameters?.docs,source:{originalSource:`{
  args: {
    readOnly: true,
  },
}`,..._.parameters?.docs?.source}}},v.parameters={...v.parameters,docs:{...v.parameters?.docs,source:{originalSource:`{
  tags: ['!autodocs'],
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Go to source' }))

    await expect(canvas.getByRole('tab', { name: 'Card.vue' })).toHaveAttribute(
      'aria-selected',
      'true',
    )

    await expect(canvas.getByRole('textbox', { name: 'Card.vue' })).toHaveFocus()
  },
}`,...v.parameters?.docs?.source}}},y.parameters={...y.parameters,docs:{...y.parameters?.docs,source:{originalSource:`{
  tags: ['!autodocs'],
  play: async ({ canvas, userEvent }) => {
    const tab = canvas.getByRole('tab', { name: 'App.vue' })

    tab.focus()
    await userEvent.keyboard('{Delete}')

    await expect(canvas.queryByRole('tab', { name: 'App.vue' })).toBeNull()

    await userEvent.click(canvas.getByRole('button', { name: 'Open files' }))

    await expect(canvas.getByRole('textbox', { name: 'App.vue' })).toHaveTextContent('import Card')
  },
}`,...y.parameters?.docs?.source}}}})))()}x();export{h as Default,g as Empty,_ as ReadOnly,y as ReopenFile,v as SourceNavigation,b as __namedExportsOrder,m as default};