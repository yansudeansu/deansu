import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{Ct as t,F as n,G,J,Q,W,at as s,ft as ee,nt,q,st as l,yt as u}from"./iframe-C9p0QuW1.js";import{n as d,t as f}from"./_plugin-vue_export-helper-QMStJ3T7.js";import{n as p,t as m}from"./UiButton-c6kxGPUu.js";import{n as h,t as g}from"./UiIcon-COd9TDVY.js";import{n as _,t as v}from"./UiText-BjQ5Bxi_.js";import{n as ne,t as y}from"./UiDependencyGraph-BQ_F_wu2.js";import{n as b,t as x}from"./UiDialog-645QsRZ7.js";import{n as re,t as ie}from"./UiEmptyState-BrYpbp2_.js";import{n as ae,t as oe}from"./UiFileExplorer-DBORaCk_.js";import{n as se,t as ce}from"./UiInspectorPanel-CPG6Vul_.js";import{n as le,t as ue}from"./UiWorkspaceToolbar-CBC6hAIW.js";import{n as de,t as et}from"./UiWorkspaceStatusBar-VPcXg_qt.js";import{n as tt,t as te}from"./UiSourceLocation-BdOOXqVS.js";import{i as rt,n as it,r,t as C}from"./card-cascade-DBQGG9tv.js";import{a,n as T,o,r as D,t as O}from"./card-diagnostics-DrKEue7T.js";import{i,n as A,r as j,t as M}from"./card-explorer-DI3awDMO.js";import{n as N,t as P}from"./UiSourceEditor-BGvWyJLC.js";import{n as F,r as I,t as L}from"./card-workspace-D3N-puxA.js";import{a as at,i as ot,n as st,r as ct,t as lt}from"./card-graph-B0Giwd2A.js";var R,z,B,V,H,U,E;function S(){return(S=e((()=>{n(),R={key:0,class:`ui-workspace-layout__toolbar`},z={class:`ui-workspace-layout__body`},B={class:`ui-workspace-layout__sidebar`},V={class:`ui-workspace-layout__content`},H={class:`ui-workspace-layout__inspector`},U={key:1,class:`ui-workspace-layout__status`},E=Q({__name:`UiWorkspaceLayout`,props:{inspectorExpanded:{type:Boolean,default:!1}},setup(e){return(n,Q)=>(s(),J(`div`,{class:t([`ui-workspace-layout`,{"ui-workspace-layout--inspector-expanded":e.inspectorExpanded}])},[n.$slots.toolbar?(s(),J(`div`,R,[l(n.$slots,`toolbar`,{},void 0,!0)])):q(``,!0),G(`div`,z,[G(`div`,B,[l(n.$slots,`sidebar`,{},void 0,!0)]),G(`div`,V,[l(n.$slots,`default`,{},void 0,!0)]),G(`div`,H,[l(n.$slots,`inspector`,{},void 0,!0)])]),n.$slots.status?(s(),J(`div`,U,[l(n.$slots,`status`,{},void 0,!0)])):q(``,!0)],2))}})})))()}var K;function c(){return(c=e((()=>{S(),d(),K=f(E,[[`__scopeId`,`data-v-d9c2e143`]])})))()}var k,Y,X,Z,w;function $(){return($=e((()=>{rt(),o(),p(),ne(),tt(),i(),b(),re(),ae(),h(),se(),_(),c(),de(),le(),N(),n(),I(),at(),A(),it(),D(),k=[{value:`explorer`,label:`Explorer`},{value:`cascade`,label:`Cascade`},{value:`diagnostics`,label:`Diagnostics`},{value:`graph`,label:`Graph`}],Y={title:`Templates/Workspace Layout`,component:K,parameters:{layout:`fullscreen`},args:{empty:!1},render:e=>({components:{UiCascadeInspector:r,UiDiagnosticsPanel:a,UiButton:m,UiDependencyGraph:y,UiSourceLocation:te,UiFindingsExplorer:j,UiDialog:x,UiEmptyState:ie,UiFileExplorer:oe,UiIcon:g,UiInspectorPanel:ce,UiSourceEditor:P,UiText:v,UiWorkspaceLayout:K,UiWorkspaceStatusBar:et,UiWorkspaceToolbar:ue},setup(){let t=u(e.empty?[]:F),n=u(e.empty?[]:L),G=u(e.empty?null:`1`),J=u(e.empty?null:1),Q=u(e.empty?[]:[`src`,`styles`]),s=u(e.empty?[]:[1,2]),q=u(`explorer`),l=u(!1),d=u(null),f=u(`card`),p=u(!1),m=u(`reset`),h=ee(`editor`),g=W(()=>s.value.flatMap(e=>n.value.filter(t=>t.id===e)));function _(e){G.value=e;let t=n.value.find(t=>String(t.id)===e);t&&(s.value.includes(t.id)||(s.value=[...s.value,t.id]),J.value=t.id)}function v(){let e=m.value===`example`;t.value=e?F:[],n.value=e?L:[],s.value=e?[1,2]:[],Q.value=e?[`src`,`styles`]:[],J.value=e?1:null,G.value=e?`1`:null,q.value=`explorer`,l.value=!1,d.value=null,f.value=`card`,p.value=!1}return{nodes:t,documents:n,selected:G,active:J,activeFile:W(()=>n.value.find(e=>e.id===J.value)),inspectorExpanded:l,expanded:Q,files:g,view:q,options:k,graphNodes:ct,graphEdges:lt,graphNodeSources:st,graphRelationshipSources:ot,graphSelection:d,cascadeTarget:f,cardCascadeTargets:C,cardDiagnostics:O,diagnosticSummaries:T,navigateSource:async function(e){let t=L.find(t=>e.documentUri.endsWith(`/`+t.label));if(!t)return;let G=n.value.find(e=>e.id===t.id);G&&G.content===t.content&&(_(String(G.id)),await nt(),e.start!==void 0&&e.end!==void 0?h.value?.selectRange(G.id,e.start,e.end):h.value?.focusFile(G.id))},cardExplorerCategories:M,confirmation:p,operation:m,selectFile:_,selectTab:function(e){J.value=e,G.value=String(e)},closeFile:function(e){let t=s.value.indexOf(e);s.value=s.value.filter(t=>t!==e),J.value===e&&(J.value=s.value[t]??s.value[t-1]??null,G.value=J.value===null?null:String(J.value))},updateContent:function(e,t){n.value=n.value.map(n=>n.id===e?{...n,content:t}:n)},replaceWorkspace:v,requestWorkspace:function(e){m.value=e,n.value.length?p.value=!0:v()}}},template:`
      <div class="workspace-layout-story">
        <ui-workspace-layout
          class="workspace-layout-story__layout"
          :inspector-expanded="inspectorExpanded"
        >
          <template #toolbar>
            <ui-workspace-toolbar heading="Workspace" :level="2">
              <template #actions>
                <ui-button
                  variant="ghost"
                  size="sm"
                  @click="requestWorkspace('reset')"
                >
                  <ui-icon name="plus" size="sm" />
                  New workspace
                </ui-button>

                <ui-button
                  variant="outline"
                  size="sm"
                  @click="requestWorkspace('example')"
                >
                  <ui-icon name="folder-open" size="sm" />
                  Load example
                </ui-button>
              </template>
            </ui-workspace-toolbar>
          </template>

          <template #sidebar>
            <ui-file-explorer
              :model-value="selected"
              v-model:expanded="expanded"
              :nodes="nodes"
              label="Files"
              :level="3"
              @update:model-value="selectFile"
            />
          </template>

          <ui-source-editor
            ref="editor"
            :files="files"
            :model-value="active"
            heading="Source editor"
            :level="3"
            @update:model-value="selectTab"
            @update:content="updateContent"
            @close="closeFile"
          >
            <template #empty-actions>
              <ui-button
                v-if="!documents.length"
                variant="outline"
                size="sm"
                @click="requestWorkspace('example')"
              >
                Load example
              </ui-button>
            </template>
          </ui-source-editor>

          <template #inspector>
            <ui-inspector-panel
              v-model="view"
              @update:model-value="inspectorExpanded = false"
              heading="Analysis"
              :level="3"
              :options="options"
              label="Analysis view"
              :status="documents.length ? 'Example findings' : 'No documents'"
            >


              <template #default="{ view: current }">
                <ui-empty-state
                  v-if="!documents.length"
                  heading="No findings yet"
                  :level="4"
                  description="Add source files to begin analysis."
                />

                <ui-findings-explorer
                  v-else-if="current === 'explorer'"
                  :categories="cardExplorerCategories"
                  :level="4"
                  @navigate="navigateSource"
                />

                <ui-cascade-inspector
                  v-else-if="current === 'cascade'"
                  v-model="cascadeTarget"
                  :targets="cardCascadeTargets"
                  @navigate="navigateSource"
                />

                <ui-diagnostics-panel
                  v-else-if="current === 'diagnostics'"
                  :diagnostics="cardDiagnostics"
                  :summaries="diagnosticSummaries"
                  :level="4"
                  @navigate="navigateSource"
                />

                <ui-dependency-graph
                  v-else
                  v-model="graphSelection"
                  v-model:expanded="inspectorExpanded"
                  expandable
                  :nodes="graphNodes"
                  :edges="graphEdges"
                  label="Example dependency graph"
                >
                  <template #node-details="{ node }">
                    <ui-source-location
                      v-for="source in graphNodeSources[node.id] ?? []"
                      :key="source.label"
                      :label="source.label"
                      @navigate="navigateSource(source)"
                    >
                      <template v-if="source.context" #context>
                        {{ source.context }}
                      </template>
                    </ui-source-location>
                  </template>

                  <template #relationship-details="{ relationship }">
                    <ui-source-location
                      v-for="source in graphRelationshipSources[relationship.edge.id] ?? []"
                      :key="source.label"
                      :label="source.label"
                      @navigate="navigateSource(source)"
                    >
                      <template v-if="source.context" #context>
                        {{ source.context }}
                      </template>
                    </ui-source-location>
                  </template>
                </ui-dependency-graph>
              </template>
            </ui-inspector-panel>
          </template>

          <template #status>
            <ui-workspace-status-bar>
              <ui-text as="span" variant="caption" tone="secondary">
                {{ documents.length }} files
              </ui-text>

              <ui-text
                v-if="activeFile"
                as="span"
                variant="caption"
                tone="secondary"
              >
                {{ activeFile.language.toUpperCase() }}
              </ui-text>

              <ui-text as="span" variant="caption" tone="secondary">
                {{ documents.length ? 'Example findings' : 'No documents' }}
              </ui-text>

              <template #trailing>
                <ui-text as="span" variant="caption" tone="secondary">
                  Local analysis, no code execution
                </ui-text>
              </template>
            </ui-workspace-status-bar>
          </template>
        </ui-workspace-layout>

        <ui-dialog
          v-model:open="confirmation"
          heading="Replace workspace?"
          description="The current files and edits will be discarded."
        >
          <template #actions>
            <ui-button variant="outline" @click="confirmation = false">
              Cancel
            </ui-button>

            <ui-button variant="danger" @click="replaceWorkspace">
              {{ operation === 'reset' ? 'New workspace' : 'Load example' }}
            </ui-button>
          </template>
        </ui-dialog>
      </div>
    `})},X={},Z={args:{empty:!0}},w=[`Default`,`Empty`],X.parameters={...X.parameters,docs:{...X.parameters?.docs,source:{originalSource:`{}`,...X.parameters?.docs?.source}}},Z.parameters={...Z.parameters,docs:{...Z.parameters?.docs,source:{originalSource:`{
  args: { empty: true },
}`,...Z.parameters?.docs?.source}}}})))()}$();export{X as Default,Z as Empty,w as __namedExportsOrder,Y as default};