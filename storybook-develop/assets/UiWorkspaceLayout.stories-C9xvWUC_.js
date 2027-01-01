import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{Ct as t,F as n,G as r,J as i,Q as a,W as o,at as s,ft as ee,nt as te,q as c,st as l,yt as u}from"./iframe-DSKNY26s.js";import{n as d,t as f}from"./_plugin-vue_export-helper-BeaddzQ0.js";import{n as p,t as m}from"./UiButton-DMp6c3eg.js";import{n as h,t as g}from"./UiIcon-CWJfAY92.js";import{n as _,t as v}from"./UiText-D_aatlJk.js";import{n as ne,t as y}from"./UiDependencyGraph-cSQQihBH.js";import{n as b,t as x}from"./UiDialog-BN5hOE7D.js";import{n as re,t as ie}from"./UiEmptyState-DU0b-Jp-.js";import{n as ae,t as oe}from"./UiFileExplorer-B8LhY6BP.js";import{n as se,t as ce}from"./UiInspectorPanel-3gDgl9vA.js";import{n as le,t as ue}from"./UiWorkspaceToolbar-DTCmgp7d.js";import{n as de,t as et}from"./UiWorkspaceStatusBar-Cs1LP6MV.js";import{n as tt,t as nt}from"./UiSourceLocation-DO4lRgkM.js";import{a as rt,i as it,o as S,t as C}from"./card-cascade-CAJDU2aV.js";import{a as w,n as T,o as E,r as D,t as O}from"./card-diagnostics-_8jxYxS-.js";import{i as k,n as A,r as j,t as M}from"./card-explorer-Bl6OZj19.js";import{n as N,t as P}from"./UiSourceEditor-SyglCqsR.js";import{n as F,r as I,t as L}from"./card-workspace-B4wIX1mj.js";import{a as at,i as ot,n as st,r as ct,t as lt}from"./card-graph-DKtlNSYP.js";var R,z,B,V,H,U,W;function G(){return(G=e((()=>{n(),R={key:0,class:`ui-workspace-layout__toolbar`},z={class:`ui-workspace-layout__body`},B={class:`ui-workspace-layout__sidebar`},V={class:`ui-workspace-layout__content`},H={class:`ui-workspace-layout__inspector`},U={key:1,class:`ui-workspace-layout__status`},W=a({__name:`UiWorkspaceLayout`,props:{inspectorExpanded:{type:Boolean,default:!1}},setup(e){return(n,a)=>(s(),i(`div`,{class:t([`ui-workspace-layout`,{"ui-workspace-layout--inspector-expanded":e.inspectorExpanded}])},[n.$slots.toolbar?(s(),i(`div`,R,[l(n.$slots,`toolbar`,{},void 0,!0)])):c(``,!0),r(`div`,z,[r(`div`,B,[l(n.$slots,`sidebar`,{},void 0,!0)]),r(`div`,V,[l(n.$slots,`default`,{},void 0,!0)]),r(`div`,H,[l(n.$slots,`inspector`,{},void 0,!0)])]),n.$slots.status?(s(),i(`div`,U,[l(n.$slots,`status`,{},void 0,!0)])):c(``,!0)],2))}})})))()}var K;function q(){return(q=e((()=>{G(),d(),K=f(W,[[`__scopeId`,`data-v-d9c2e143`]])})))()}var J,Y,X,Z,Q;function $(){return($=e((()=>{S(),E(),p(),ne(),tt(),k(),b(),re(),ae(),h(),se(),_(),q(),de(),le(),N(),n(),I(),at(),A(),it(),D(),J=[{value:`explorer`,label:`Explorer`},{value:`cascade`,label:`Cascade`},{value:`diagnostics`,label:`Diagnostics`},{value:`graph`,label:`Graph`}],Y={title:`Templates/Workspace Layout`,component:K,parameters:{layout:`fullscreen`},args:{empty:!1},render:e=>({components:{UiCascadeInspector:rt,UiDiagnosticsPanel:w,UiButton:m,UiDependencyGraph:y,UiSourceLocation:nt,UiFindingsExplorer:j,UiDialog:x,UiEmptyState:ie,UiFileExplorer:oe,UiIcon:g,UiInspectorPanel:ce,UiSourceEditor:P,UiText:v,UiWorkspaceLayout:K,UiWorkspaceStatusBar:et,UiWorkspaceToolbar:ue},setup(){let t=u(e.empty?[]:F),n=u(e.empty?[]:L),r=u(e.empty?null:`1`),i=u(e.empty?null:1),a=u(e.empty?[]:[`src`,`styles`]),s=u(e.empty?[]:[1,2]),c=u(`explorer`),l=u(!1),d=u(null),f=u(`card`),p=u(!1),m=u(`reset`),h=ee(`editor`),g=o(()=>s.value.flatMap(e=>n.value.filter(t=>t.id===e)));function _(e){r.value=e;let t=n.value.find(t=>String(t.id)===e);t&&(s.value.includes(t.id)||(s.value=[...s.value,t.id]),i.value=t.id)}function v(){let e=m.value===`example`;t.value=e?F:[],n.value=e?L:[],s.value=e?[1,2]:[],a.value=e?[`src`,`styles`]:[],i.value=e?1:null,r.value=e?`1`:null,c.value=`explorer`,l.value=!1,d.value=null,f.value=`card`,p.value=!1}return{nodes:t,documents:n,selected:r,active:i,activeFile:o(()=>n.value.find(e=>e.id===i.value)),inspectorExpanded:l,expanded:a,files:g,view:c,options:J,graphNodes:ct,graphEdges:lt,graphNodeSources:st,graphRelationshipSources:ot,graphSelection:d,cascadeTarget:f,cardCascadeTargets:C,cardDiagnostics:O,diagnosticSummaries:T,navigateSource:async function(e){let t=L.find(t=>e.documentUri.endsWith(`/`+t.label));if(!t)return;let r=n.value.find(e=>e.id===t.id);r&&r.content===t.content&&(_(String(r.id)),await te(),e.start!==void 0&&e.end!==void 0?h.value?.selectRange(r.id,e.start,e.end):h.value?.focusFile(r.id))},cardExplorerCategories:M,confirmation:p,operation:m,selectFile:_,selectTab:function(e){i.value=e,r.value=String(e)},closeFile:function(e){let t=s.value.indexOf(e);s.value=s.value.filter(t=>t!==e),i.value===e&&(i.value=s.value[t]??s.value[t-1]??null,r.value=i.value===null?null:String(i.value))},updateContent:function(e,t){n.value=n.value.map(n=>n.id===e?{...n,content:t}:n)},replaceWorkspace:v,requestWorkspace:function(e){m.value=e,n.value.length?p.value=!0:v()}}},template:`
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
    `})},X={},Z={args:{empty:!0}},Q=[`Default`,`Empty`],X.parameters={...X.parameters,docs:{...X.parameters?.docs,source:{originalSource:`{}`,...X.parameters?.docs?.source}}},Z.parameters={...Z.parameters,docs:{...Z.parameters?.docs,source:{originalSource:`{
  args: { empty: true },
}`,...Z.parameters?.docs?.source}}}})))()}$();export{X as Default,Z as Empty,Q as __namedExportsOrder,Y as default};