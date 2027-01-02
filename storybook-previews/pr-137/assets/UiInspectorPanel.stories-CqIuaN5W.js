import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{F as t,Mt as n,jt as r,yt as i}from"./iframe-B4t-Affk.js";import{n as a,t as o}from"./UiEmptyState-BpXHECKW.js";import{n as s,t as c}from"./UiInspectorPanel-IgBOBQbj.js";import{a as l,i as u,o as d,t as f}from"./card-cascade-DdrzSy8z.js";import{a as p,n as m,o as h,r as g,t as _}from"./card-diagnostics-CPyZHa3X.js";import{i as v,n as y,r as b,t as x}from"./card-explorer-DzeLRtPI.js";var S,C,w,T,E,D,O,k,A,j;function M(){return(M=e((()=>{r(),d(),h(),v(),a(),s(),t(),y(),u(),g(),n(),{expect:S}=__STORYBOOK_MODULE_TEST__,C={title:`Organisms/Inspector Panel`,component:c,parameters:{layout:`padded`},args:{heading:`Analysis`,level:2,label:`Analysis view`,modelValue:`explorer`,options:[{value:`explorer`,label:`Explorer`},{value:`cascade`,label:`Cascade`},{value:`diagnostics`,label:`Diagnostics`},{value:`graph`,label:`Graph`}],status:`4 documents, 3 style rules`,busy:!1,empty:!1},render:e=>({components:{UiCascadeInspector:l,UiDiagnosticsPanel:p,UiFindingsExplorer:b,UiEmptyState:o,UiInspectorPanel:c},setup(){let t=i(e.modelValue),n=i(`card`);return{args:e,selection:t,cardExplorerCategories:x,cascadeTarget:n,cardCascadeTargets:f,cardDiagnostics:_,diagnosticSummaries:m}},template:`
      <div class="inspector-panel-story">
        <ui-inspector-panel
          v-model="selection"
          :heading="args.heading"
          :level="args.level"
          :label="args.label"
          :options="args.options"
          :status="args.status ?? ''"
          :busy="args.busy ?? false"
        >
          <template #default="{ view }">
            <ui-empty-state
              v-if="args.empty"
              heading="No findings yet"
              :level="3"
              description="Add source files to begin analysis."
            />

            <ui-findings-explorer
                  v-else-if="view === 'explorer'"
                  :categories="cardExplorerCategories"
                  :level="3"

                />

            <ui-cascade-inspector
              v-else-if="view === 'cascade'"
              v-model="cascadeTarget"
              :targets="cardCascadeTargets"
            />

            <ui-diagnostics-panel
                  v-else-if="view === 'diagnostics'"
                  :diagnostics="cardDiagnostics"
                  :summaries="diagnosticSummaries"
                  :level="3"
                />

            <ui-empty-state
              v-else
              heading="Dependency graph"
              :level="3"
              description="Graph content is supplied by the consumer."
            />
          </template>
        </ui-inspector-panel>
      </div>
    `})},w={},T={args:{modelValue:`cascade`,status:`Inferred results`}},E={args:{modelValue:`diagnostics`,status:`1 warning`}},D={args:{modelValue:`graph`,status:``}},O={args:{empty:!0,status:`No documents`}},k={args:{busy:!0,status:`Updating analysis. Showing previous results.`}},A={tags:[`!autodocs`],play:async({canvas:e,userEvent:t})=>{e.getByRole(`radio`,{name:`Explorer`}).focus(),await t.keyboard(`{ArrowRight}`),await S(e.getByRole(`radio`,{name:`Cascade`})).toBeChecked(),await S(e.getByText(`article.card`)).toBeVisible()}},j=[`Explorer`,`Cascade`,`Diagnostics`,`Graph`,`Empty`,`Updating`,`ViewNavigation`],w.parameters={...w.parameters,docs:{...w.parameters?.docs,source:{originalSource:`{}`,...w.parameters?.docs?.source}}},T.parameters={...T.parameters,docs:{...T.parameters?.docs,source:{originalSource:`{
  args: { modelValue: 'cascade', status: 'Inferred results' },
}`,...T.parameters?.docs?.source}}},E.parameters={...E.parameters,docs:{...E.parameters?.docs,source:{originalSource:`{
  args: { modelValue: 'diagnostics', status: '1 warning' },
}`,...E.parameters?.docs?.source}}},D.parameters={...D.parameters,docs:{...D.parameters?.docs,source:{originalSource:`{
  args: { modelValue: 'graph', status: '' },
}`,...D.parameters?.docs?.source}}},O.parameters={...O.parameters,docs:{...O.parameters?.docs,source:{originalSource:`{
  args: { empty: true, status: 'No documents' },
}`,...O.parameters?.docs?.source}}},k.parameters={...k.parameters,docs:{...k.parameters?.docs,source:{originalSource:`{
  args: {
    busy: true,
    status: 'Updating analysis. Showing previous results.',
  },
}`,...k.parameters?.docs?.source}}},A.parameters={...A.parameters,docs:{...A.parameters?.docs,source:{originalSource:`{
  tags: ['!autodocs'],
  play: async ({ canvas, userEvent }) => {
    const explorer = canvas.getByRole('radio', { name: 'Explorer' })

    explorer.focus()
    await userEvent.keyboard('{ArrowRight}')

    await expect(canvas.getByRole('radio', { name: 'Cascade' })).toBeChecked()

    await expect(canvas.getByText('article.card')).toBeVisible()
  },
}`,...A.parameters?.docs?.source}}}})))()}M();export{T as Cascade,E as Diagnostics,O as Empty,w as Explorer,D as Graph,k as Updating,A as ViewNavigation,j as __namedExportsOrder,C as default};