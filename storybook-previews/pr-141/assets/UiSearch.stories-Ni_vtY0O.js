import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{F as d,Ot as l,W as u,_t as c,dt as s,kt as o}from"./iframe-CkQ8-6sr.js";import{a,i,n,r,t}from"./search-fixtures-BzXlfoAJ.js";var f,p,m,h,g,_,v,y,b,x,S;function C(){return(C=e((()=>{l(),a(),d(),r(),o(),{useArgs:f}=__STORYBOOK_MODULE_PREVIEW_API__,{expect:p,fn:m}=__STORYBOOK_MODULE_TEST__,h={title:`Organisms/Search`,component:i,parameters:{layout:`centered`,docs:{description:{component:`A modal search interface with an editable combobox, keyboard-accessible results, optional global shortcut and focus restoration. Search results are supplied by the consuming application.`}}},args:{modelValue:``,results:t,label:`Search documentation`,placeholder:`Search docs...`,emptyMessage:`No matching documentation found.`,shortcut:!1,"onUpdate:modelValue":m(),onSelect:m()},argTypes:{modelValue:{control:`text`,description:`The current search query.`},results:{control:`object`,description:`Results supplied by the consumer. This story filters the supplied sample collection against the current query.`},label:{control:`text`,description:`Visible button label and accessible name of the search interface.`},placeholder:{control:`text`},emptyMessage:{control:`text`},shortcut:{control:`boolean`,description:`Enable the platform-specific search keyboard shortcut.`},"onUpdate:modelValue":{control:!1},onSelect:{control:!1}},render:e=>{let[,d]=f();return{components:{UiSearch:i},setup(){let l=c(e.modelValue),o=u(()=>n(e.results,l.value));return s(()=>e.modelValue,e=>{l.value=e}),{args:e,query:l,results:o,updateQuery:function(u){l.value=u,d({modelValue:u}),e[`onUpdate:modelValue`]?.(u)},selectResult:function(d){e.onSelect?.(d)}}},template:`
        <ui-search
          :model-value="query"
          :results="results"
          :label="args.label"
          :placeholder="args.placeholder"
          :empty-message="args.emptyMessage"
          :shortcut="args.shortcut"
          @update:model-value="updateQuery"
          @select="selectResult"
        />
      `}}},g={},_={args:{modelValue:`class`},play:async({canvas:e,userEvent:d,args:l})=>{await d.click(e.getByRole(`button`,{name:l.label})),await p(e.getByRole(`dialog`,{name:l.label})).toBeVisible(),await p(e.getByRole(`combobox`,{name:l.label})).toHaveFocus(),await p(e.getByRole(`listbox`)).toBeVisible()}},v={args:{modelValue:`nonexistent`},play:async({canvas:e,userEvent:d,args:l})=>{await d.click(e.getByRole(`button`,{name:l.label})),await p(e.getByRole(`dialog`,{name:l.label})).toBeVisible(),await p(e.getByRole(`combobox`,{name:l.label})).toHaveFocus(),await p(e.getByRole(`status`)).toHaveTextContent(`No matching documentation found.`)}},y={args:{shortcut:!0}},b={args:{label:`Find styles`,placeholder:`Search styles...`,emptyMessage:`No matching styles found.`}},x={tags:[`!autodocs`],play:async({canvas:e,userEvent:d,args:l})=>{let u=e.getByRole(`button`,{name:l.label}),c=n(l.results,`a`)[1];if(!c)throw Error(`Keyboard selection requires at least two matching results.`);await d.click(u);let s=e.getByRole(`dialog`,{name:l.label}),o=e.getByRole(`combobox`,{name:l.label});await p(o).toHaveFocus(),await d.type(o,`a`),await p(o).toHaveValue(`a`),await e.findAllByRole(`option`),await d.keyboard(`{ArrowDown}`),await p(e.getByRole(`option`,{selected:!0})).toHaveTextContent(c.title),await d.keyboard(`{Enter}`),await p(l.onSelect).toHaveBeenCalledWith(c),await p(s).not.toBeVisible(),await p(u).toHaveFocus()}},S=[`Default`,`WithResults`,`NoResults`,`WithShortcut`,`CustomMessages`,`KeyboardSelection`],g.parameters={...g.parameters,docs:{...g.parameters?.docs,source:{originalSource:`{}`,...g.parameters?.docs?.source}}},_.parameters={..._.parameters,docs:{..._.parameters?.docs,source:{originalSource:`{
  args: {
    modelValue: 'class',
  },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: args.label }))

    await expect(canvas.getByRole('dialog', { name: args.label })).toBeVisible()
    await expect(canvas.getByRole('combobox', { name: args.label })).toHaveFocus()
    await expect(canvas.getByRole('listbox')).toBeVisible()
  },
}`,..._.parameters?.docs?.source}}},v.parameters={...v.parameters,docs:{...v.parameters?.docs,source:{originalSource:`{
  args: {
    modelValue: 'nonexistent',
  },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: args.label }))

    await expect(canvas.getByRole('dialog', { name: args.label })).toBeVisible()
    await expect(canvas.getByRole('combobox', { name: args.label })).toHaveFocus()
    await expect(canvas.getByRole('status')).toHaveTextContent('No matching documentation found.')
  },
}`,...v.parameters?.docs?.source}}},y.parameters={...y.parameters,docs:{...y.parameters?.docs,source:{originalSource:`{
  args: {
    shortcut: true,
  },
}`,...y.parameters?.docs?.source}}},b.parameters={...b.parameters,docs:{...b.parameters?.docs,source:{originalSource:`{
  args: {
    label: 'Find styles',
    placeholder: 'Search styles...',
    emptyMessage: 'No matching styles found.',
  },
}`,...b.parameters?.docs?.source}}},x.parameters={...x.parameters,docs:{...x.parameters?.docs,source:{originalSource:`{
  tags: ['!autodocs'],
  play: async ({ canvas, userEvent, args }) => {
    const trigger = canvas.getByRole('button', { name: args.label })
    const query = 'a'
    const result = filterSearchResults(args.results, query)[1]

    if (!result) {
      throw new Error('Keyboard selection requires at least two matching results.')
    }

    await userEvent.click(trigger)

    const dialog = canvas.getByRole('dialog', { name: args.label })
    const input = canvas.getByRole('combobox', { name: args.label })

    await expect(input).toHaveFocus()

    await userEvent.type(input, query)

    await expect(input).toHaveValue(query)

    await canvas.findAllByRole('option')

    await userEvent.keyboard('{ArrowDown}')

    await expect(canvas.getByRole('option', { selected: true })).toHaveTextContent(result.title)

    await userEvent.keyboard('{Enter}')

    await expect(args.onSelect).toHaveBeenCalledWith(result)
    await expect(dialog).not.toBeVisible()
    await expect(trigger).toHaveFocus()
  },
}`,...x.parameters?.docs?.source}}}})))()}C();export{b as CustomMessages,g as Default,x as KeyboardSelection,v as NoResults,_ as WithResults,y as WithShortcut,S as __namedExportsOrder,h as default};