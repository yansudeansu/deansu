import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{F as t,Mt as n,ft as r,jt as i}from"./iframe-B4t-Affk.js";import{n as a,t as o}from"./UiButton-D0Bt0ur4.js";import{n as s,t as c}from"./UiCodeEditor-oN3A4W17.js";var l,u,d,f,p,m,h,g,_,v,y,b,x,S,C,w,T,E,D,O,k,A,j;function M(){return(M=e((()=>{i(),a(),s(),t(),n(),{useArgs:l}=__STORYBOOK_MODULE_PREVIEW_API__,{expect:u,fn:d,waitFor:f}=__STORYBOOK_MODULE_TEST__,p=`/* Shared component styles */
:root {
  --color-primary: #195fa3;
}

.button {
  padding: 8px 16px;
  border-radius: 8px;
  background-color: var(--color-primary);
  color: white;
}

.button:hover {
  background-color: #124778;
}`,m=`<article class="card">
  <h2 class="card-title">Project settings</h2>

  <p>Manage your project preferences.</p>

  <button class="button">
    Save changes
  </button>
</article>`,h={title:`Molecules/Code Editor`,component:c,parameters:{layout:`padded`,docs:{description:{component:`An accessible source editor with language-aware highlighting, line numbers and editing history. Uses the Deansu design system syntax colors.`}}},args:{modelValue:p,label:`CSS source`,language:`css`,readOnly:!1,wrap:!1,fill:!1,"onUpdate:modelValue":d()},argTypes:{modelValue:{control:`text`,description:`Current source document.`},label:{control:`text`,description:`Accessible name of the editor.`},language:{control:`inline-radio`,options:[`text`,`html`,`css`,`javascript`,`jsx`,`typescript`,`tsx`,`vue`,`svelte`]},readOnly:{control:`boolean`},wrap:{control:`boolean`,description:`Wrap long lines instead of scrolling horizontally.`},fill:{control:`boolean`,description:`Fill a container with a defined height and scroll internally.`},"onUpdate:modelValue":{control:!1}},render:e=>{let[,t]=l();function n(n){t({modelValue:n}),e[`onUpdate:modelValue`]?.(n)}return{components:{UiCodeEditor:c},setup:()=>({args:e,updateValue:n}),template:`
        <ui-code-editor
          :model-value="args.modelValue"
          :label="args.label"
          :language="args.language"
          :read-only="args.readOnly"
          :wrap="args.wrap"
          :fill="args.fill"
          @update:model-value="updateValue"
        />
      `}}},g={},_={args:{modelValue:m,label:`HTML source`,language:`html`}},v={args:{modelValue:`Understand how styles connect across your project.`,label:`Plain text source`,language:`text`}},y={args:{readOnly:!0},play:async({canvas:e})=>{let t=e.getByRole(`textbox`,{name:`CSS source`});await u(t).toHaveAttribute(`aria-readonly`,`true`),await u(t).toHaveAttribute(`contenteditable`,`false`)}},b={args:{modelValue:`.card { display: grid; grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr)); gap: var(--deansu-space-16); }`,wrap:!0}},x={args:{fill:!0,modelValue:Array.from({length:40},(e,t)=>`.item-`+(t+1)+` { padding: 8px; }`).join(`
`)},parameters:{docs:{description:{story:`The editor fills a constrained container. Long documents scroll inside the editor.`}}},decorators:[()=>({template:`<div class="code-editor-story__container"><story /></div>`})],play:async({canvas:e})=>{let t=e.getByRole(`textbox`,{name:`CSS source`}),n=t.closest(`.code-editor-story__container`),r=t.closest(`.cm-editor`),i=t.closest(`.cm-scroller`);if(!n||!r||!i)throw Error(`Missing constrained editor markup.`);await f(async()=>{await u(n.clientHeight).toBeGreaterThan(0),await u(Math.abs(r.getBoundingClientRect().height-n.getBoundingClientRect().height)).toBeLessThan(1),await u(i.scrollHeight).toBeGreaterThan(i.clientHeight),await u(n.scrollHeight).toBeLessThanOrEqual(n.clientHeight+1)});let a=i.scrollTop;i.scrollTop=100,await f(async()=>{await u(i.scrollTop).toBeGreaterThan(0)}),i.scrollTop=a}},S={args:{modelValue:``,label:`Editable source`,language:`text`},play:async({args:e,canvas:t,userEvent:n})=>{let r=t.getByRole(`textbox`,{name:`Editable source`});await n.click(r),await n.keyboard(`body`),await u(r).toHaveTextContent(`body`),await u(e[`onUpdate:modelValue`]).toHaveBeenLastCalledWith(`body`)}},C={render:e=>{let[,t]=l();return{components:{UiCodeEditor:c,UiButton:o},setup(){let n=r(`editor`);return{args:e,selectDeclaration:function(){let t=e.modelValue.indexOf(`color: white;`);t>=0&&n.value?.selectRange(t,t+13)},updateValue:function(e){t({modelValue:e})}}},template:`
        <div>
          <ui-button @click="selectDeclaration">Select declaration</ui-button>

          <ui-code-editor
            ref="editor"
            v-bind="args"
            @update:model-value="updateValue"
          />
        </div>
      `}},play:async({args:e,canvas:t,userEvent:n})=>{let r=t.getByRole(`textbox`,{name:`CSS source`});await n.click(t.getByRole(`button`,{name:`Select declaration`})),await u(r).toHaveFocus(),await f(async()=>{await u(r.ownerDocument.getSelection()?.toString()).toBe(`color: white;`)}),await u(e[`onUpdate:modelValue`]).not.toHaveBeenCalled()}},w={render:e=>({components:{UiCodeEditor:c,UiButton:o},setup:()=>({args:e}),template:`
      <div>
        <ui-code-editor
          :model-value="args.modelValue"
          :label="args.label"
          :language="args.language"
        />

        <ui-button>Next control</ui-button>
      </div>
    `}),play:async({canvas:e,userEvent:t})=>{let n=e.getByRole(`textbox`,{name:`CSS source`});await t.click(n),await u(n).toHaveFocus(),await t.tab(),await u(e.getByRole(`button`,{name:`Next control`})).toHaveFocus()}},T={args:{label:`JavaScript source`,language:`javascript`,modelValue:`export function createCard(title) {
  const card = document.createElement('article')
  card.className = 'card'
  card.textContent = title
  return card
}`}},E={args:{label:`JSX source`,language:`jsx`,modelValue:`import './card.css'

export function Card({ title }) {
  return (
    <article className="card">
      <h2 className="card-title">{title}</h2>
    </article>
  )
}`}},D={args:{label:`TSX source`,language:`tsx`,modelValue:`import './card.css'

interface CardProps {
  title: string
}

export function Card({ title }: CardProps) {
  return (
    <article className="card">
      <h2 className="card-title">{title}</h2>
    </article>
  )
}`}},O={args:{label:`Vue source`,language:`vue`,modelValue:`<script setup lang="ts">
defineProps<{ title: string }>()
<\/script>

<template>
  <article class="card">
    <h2 class="card-title">{{ title }}</h2>
  </article>
</template>

<style scoped>
.card {
  padding: 1rem;
}
</style>`}},k={args:{label:`Angular source`,language:`typescript`,modelValue:`import { Component, input } from '@angular/core'

@Component({
  selector: 'app-card',
  templateUrl: './card.html',
  styleUrl: './card.css',
})
export class Card {
  readonly title = input.required<string>()
}`}},A={args:{label:`Svelte source`,language:`svelte`,modelValue:`<script lang="ts">
  let { title }: { title: string } = $props()
<\/script>

<article class="card">
  <h2 class="card-title">{title}</h2>
</article>

<style>
  .card {
    padding: 1rem;
  }
</style>`}},j=[`CSS`,`HTML`,`PlainText`,`ReadOnly`,`Wrapped`,`Fill`,`Editing`,`SourceNavigation`,`KeyboardNavigation`,`JavaScript`,`JSX`,`TSX`,`Vue`,`Angular`,`Svelte`],g.parameters={...g.parameters,docs:{...g.parameters?.docs,source:{originalSource:`{}`,...g.parameters?.docs?.source}}},_.parameters={..._.parameters,docs:{..._.parameters?.docs,source:{originalSource:`{
  args: {
    modelValue: htmlSource,
    label: 'HTML source',
    language: 'html',
  },
}`,..._.parameters?.docs?.source}}},v.parameters={...v.parameters,docs:{...v.parameters?.docs,source:{originalSource:`{
  args: {
    modelValue: 'Understand how styles connect across your project.',
    label: 'Plain text source',
    language: 'text',
  },
}`,...v.parameters?.docs?.source}}},y.parameters={...y.parameters,docs:{...y.parameters?.docs,source:{originalSource:`{
  args: {
    readOnly: true,
  },
  play: async ({ canvas }) => {
    const editor = canvas.getByRole('textbox', { name: 'CSS source' })

    await expect(editor).toHaveAttribute('aria-readonly', 'true')
    await expect(editor).toHaveAttribute('contenteditable', 'false')
  },
}`,...y.parameters?.docs?.source}}},b.parameters={...b.parameters,docs:{...b.parameters?.docs,source:{originalSource:`{
  args: {
    modelValue:
      '.card { display: grid; grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr)); gap: var(--deansu-space-16); }',
    wrap: true,
  },
}`,...b.parameters?.docs?.source}}},x.parameters={...x.parameters,docs:{...x.parameters?.docs,source:{originalSource:`{
  args: {
    fill: true,
    modelValue: Array.from(
      { length: 40 },
      (_, index) => '.item-' + (index + 1) + ' { padding: 8px; }',
    ).join('\\n'),
  },
  parameters: {
    docs: {
      description: {
        story: 'The editor fills a constrained container. Long documents scroll inside the editor.',
      },
    },
  },
  decorators: [
    () => ({
      template: '<div class="code-editor-story__container"><story /></div>',
    }),
  ],
  play: async ({ canvas }) => {
    const textbox = canvas.getByRole('textbox', { name: 'CSS source' })
    const container = textbox.closest<HTMLElement>('.code-editor-story__container')
    const editor = textbox.closest<HTMLElement>('.cm-editor')
    const scroller = textbox.closest<HTMLElement>('.cm-scroller')

    if (!container || !editor || !scroller) {
      throw new Error('Missing constrained editor markup.')
    }

    await waitFor(async () => {
      await expect(container.clientHeight).toBeGreaterThan(0)
      await expect(
        Math.abs(editor.getBoundingClientRect().height - container.getBoundingClientRect().height),
      ).toBeLessThan(1)
      await expect(scroller.scrollHeight).toBeGreaterThan(scroller.clientHeight)
      await expect(container.scrollHeight).toBeLessThanOrEqual(container.clientHeight + 1)
    })

    const initialScrollTop = scroller.scrollTop

    scroller.scrollTop = 100

    await waitFor(async () => {
      await expect(scroller.scrollTop).toBeGreaterThan(0)
    })

    scroller.scrollTop = initialScrollTop
  },
}`,...x.parameters?.docs?.source}}},S.parameters={...S.parameters,docs:{...S.parameters?.docs,source:{originalSource:`{
  args: {
    modelValue: '',
    label: 'Editable source',
    language: 'text',
  },
  play: async ({ args, canvas, userEvent }) => {
    const editor = canvas.getByRole('textbox', { name: 'Editable source' })

    await userEvent.click(editor)
    await userEvent.keyboard('body')

    await expect(editor).toHaveTextContent('body')
    await expect(args['onUpdate:modelValue']).toHaveBeenLastCalledWith('body')
  },
}`,...S.parameters?.docs?.source}}},C.parameters={...C.parameters,docs:{...C.parameters?.docs,source:{originalSource:`{
  render: (args) => {
    const [, updateArgs] = useArgs<CodeEditorStoryArgs>()

    return {
      components: { UiCodeEditor, UiButton },
      setup() {
        const editor = useTemplateRef<InstanceType<typeof UiCodeEditor>>('editor')

        function selectDeclaration(): void {
          const declaration = 'color: white;'
          const start = args.modelValue.indexOf(declaration)

          if (start >= 0) {
            editor.value?.selectRange(start, start + declaration.length)
          }
        }

        function updateValue(value: string): void {
          updateArgs({ modelValue: value })
        }

        return { args, selectDeclaration, updateValue }
      },
      template: \`
        <div>
          <ui-button @click="selectDeclaration">Select declaration</ui-button>

          <ui-code-editor
            ref="editor"
            v-bind="args"
            @update:model-value="updateValue"
          />
        </div>
      \`,
    }
  },
  play: async ({ args, canvas, userEvent }) => {
    const editor = canvas.getByRole('textbox', { name: 'CSS source' })

    await userEvent.click(canvas.getByRole('button', { name: 'Select declaration' }))

    await expect(editor).toHaveFocus()

    await waitFor(async () => {
      await expect(editor.ownerDocument.getSelection()?.toString()).toBe('color: white;')
    })

    await expect(args['onUpdate:modelValue']).not.toHaveBeenCalled()
  },
}`,...C.parameters?.docs?.source}}},w.parameters={...w.parameters,docs:{...w.parameters?.docs,source:{originalSource:`{
  render: (args) => ({
    components: { UiCodeEditor, UiButton },
    setup: () => ({ args }),
    template: \`
      <div>
        <ui-code-editor
          :model-value="args.modelValue"
          :label="args.label"
          :language="args.language"
        />

        <ui-button>Next control</ui-button>
      </div>
    \`,
  }),
  play: async ({ canvas, userEvent }) => {
    const editor = canvas.getByRole('textbox', { name: 'CSS source' })

    await userEvent.click(editor)
    await expect(editor).toHaveFocus()

    await userEvent.tab()

    await expect(canvas.getByRole('button', { name: 'Next control' })).toHaveFocus()
  },
}`,...w.parameters?.docs?.source}}},T.parameters={...T.parameters,docs:{...T.parameters?.docs,source:{originalSource:`{
  args: {
    label: 'JavaScript source',
    language: 'javascript',
    modelValue: \`export function createCard(title) {
  const card = document.createElement('article')
  card.className = 'card'
  card.textContent = title
  return card
}\`,
  },
}`,...T.parameters?.docs?.source}}},E.parameters={...E.parameters,docs:{...E.parameters?.docs,source:{originalSource:`{
  args: {
    label: 'JSX source',
    language: 'jsx',
    modelValue: \`import './card.css'

export function Card({ title }) {
  return (
    <article className="card">
      <h2 className="card-title">{title}</h2>
    </article>
  )
}\`,
  },
}`,...E.parameters?.docs?.source}}},D.parameters={...D.parameters,docs:{...D.parameters?.docs,source:{originalSource:`{
  args: {
    label: 'TSX source',
    language: 'tsx',
    modelValue: \`import './card.css'

interface CardProps {
  title: string
}

export function Card({ title }: CardProps) {
  return (
    <article className="card">
      <h2 className="card-title">{title}</h2>
    </article>
  )
}\`,
  },
}`,...D.parameters?.docs?.source}}},O.parameters={...O.parameters,docs:{...O.parameters?.docs,source:{originalSource:`{
  args: {
    label: 'Vue source',
    language: 'vue',
    modelValue: \`<script setup lang="ts">
defineProps<{ title: string }>()
<\/script>

<template>
  <article class="card">
    <h2 class="card-title">{{ title }}</h2>
  </article>
</template>

<style scoped>
.card {
  padding: 1rem;
}
</style>\`,
  },
}`,...O.parameters?.docs?.source}}},k.parameters={...k.parameters,docs:{...k.parameters?.docs,source:{originalSource:`{
  args: {
    label: 'Angular source',
    language: 'typescript',
    modelValue: \`import { Component, input } from '@angular/core'

@Component({
  selector: 'app-card',
  templateUrl: './card.html',
  styleUrl: './card.css',
})
export class Card {
  readonly title = input.required<string>()
}\`,
  },
}`,...k.parameters?.docs?.source}}},A.parameters={...A.parameters,docs:{...A.parameters?.docs,source:{originalSource:`{
  args: {
    label: 'Svelte source',
    language: 'svelte',
    modelValue: \`<script lang="ts">
  let { title }: { title: string } = $props()
<\/script>

<article class="card">
  <h2 class="card-title">{title}</h2>
</article>

<style>
  .card {
    padding: 1rem;
  }
</style>\`,
  },
}`,...A.parameters?.docs?.source}}}})))()}M();export{k as Angular,g as CSS,S as Editing,x as Fill,_ as HTML,E as JSX,T as JavaScript,w as KeyboardNavigation,v as PlainText,y as ReadOnly,C as SourceNavigation,A as Svelte,D as TSX,O as Vue,b as Wrapped,j as __namedExportsOrder,h as default};