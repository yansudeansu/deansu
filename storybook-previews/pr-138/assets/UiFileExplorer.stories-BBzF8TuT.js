import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{F as t,W as n,yt as r}from"./iframe-DSKNY26s.js";import{n as i,t as a}from"./UiButton-DMp6c3eg.js";import{n as o,t as s}from"./UiInput-rtB_eAtB.js";import{n as c,t as l}from"./UiText-D_aatlJk.js";import{n as u,t as d}from"./UiDialog-BN5hOE7D.js";import{n as f,t as p}from"./UiFileExplorer-B8LhY6BP.js";function m(e,t){for(let n of e){if(n.id===t)return n;if(n.kind===`folder`){let e=m(n.children,t);if(e)return e}}}function h(e,t,n){return e.flatMap(e=>{if(e.id===t){let t=n(e);return t?[t]:[]}return e.kind===`folder`?[{...e,children:h(e.children,t,n)}]:[e]})}function g(e,t){if(e.some(e=>e.id===t))return e;for(let n of e)if(n.kind===`folder`){let e=g(n.children,t);if(e)return e}}var _,v,y,b,x;function S(){return(S=e((()=>{i(),u(),f(),o(),c(),t(),_={title:`Organisms/File Explorer`,component:p,parameters:{layout:`padded`,docs:{description:{component:`A controlled file explorer with hierarchical navigation and file management requests. Workspace mutations belong to the consumer.`}}},args:{label:`Files`,level:2,modelValue:`app`,expanded:[`src`,`styles`],nodes:[{id:`src`,label:`src`,kind:`folder`,children:[{id:`app`,label:`App.vue`,kind:`file`},{id:`button`,label:`Button.vue`,kind:`file`}]},{id:`styles`,label:`styles`,kind:`folder`,children:[{id:`tokens`,label:`tokens.css`,kind:`file`},{id:`global`,label:`global.css`,kind:`file`}]}]},render:e=>({components:{UiFileExplorer:p,UiDialog:d,UiInput:s,UiButton:a,UiText:l},setup(){let t=r(e.nodes),i=r(e.modelValue),a=r(e.expanded),o=r(!1),s=r(`file`),c=r(null),l=r(``),u=1,d=n(()=>{switch(s.value){case`file`:return`New file`;case`folder`:return`New folder`;case`rename`:return`Rename item`;case`remove`:return`Delete item?`}}),f=n(()=>s.value===`remove`?`The selected item and any nested files will be removed.`:`Enter a name for the item.`),p=n(()=>{if(s.value===`remove`)return``;let e=l.value.trim();if(!e)return`Enter a name.`;if(e===`.`||e===`..`||/[/\\\\]/.test(e))return`Enter a single file or folder name.`;let n=m(t.value,c.value);return(s.value===`rename`&&c.value!==null?g(t.value,c.value)??[]:n?.kind===`folder`?n.children:t.value).some(t=>t.label.toLowerCase()===e.toLowerCase()&&(s.value!==`rename`||t.id!==c.value))?`An item with this name already exists.`:``});return{args:e,nodes:t,selected:i,expanded:a,open:o,operation:s,name:l,heading:d,description:f,error:p,begin:function(e,n){s.value=e,c.value=n,l.value=e===`rename`?m(t.value,n)?.label??``:``,o.value=!0},confirm:function(){if(p.value)return;let e=c.value;switch(s.value){case`remove`:e!==null&&(t.value=h(t.value,e,()=>null),i.value=null,a.value=a.value.filter(e=>m(t.value,e)?.kind===`folder`));break;case`rename`:e!==null&&(t.value=h(t.value,e,e=>({...e,label:l.value.trim()})));break;case`file`:case`folder`:{let n=`story-item-${u}`;u+=1;let r=s.value===`folder`?{id:n,label:l.value.trim(),kind:`folder`,children:[]}:{id:n,label:l.value.trim(),kind:`file`};e===null?t.value=[...t.value,r]:(t.value=h(t.value,e,e=>e.kind===`folder`?{...e,children:[...e.children,r]}:e),a.value.includes(e)||(a.value=[...a.value,e])),i.value=n}}o.value=!1}}},template:`
      <ui-file-explorer
        v-model="selected"
        v-model:expanded="expanded"
        :nodes="nodes"
        :label="args.label"
        :level="args.level"
        @create-file="begin('file', $event)"
        @create-folder="begin('folder', $event)"
        @rename="begin('rename', $event)"
        @remove="begin('remove', $event)"
      />

      <ui-dialog
        v-model:open="open"
        :heading="heading"
        :description="description"
      >
        <template v-if="operation !== 'remove'">
          <ui-input
            v-model="name"
            aria-label="Item name"
            @keydown.enter.prevent="confirm"
          />
          <ui-text v-if="name && error" variant="caption" role="status">
            {{ error }}
          </ui-text>
        </template>

        <template #actions>
          <ui-button variant="secondary" @click="open = false">
            Cancel
          </ui-button>
          <ui-button
            :variant="operation === 'remove' ? 'danger' : 'primary'"
            :disabled="Boolean(error)"
            @click="confirm"
          >
            {{ operation === 'remove' ? 'Delete' : 'Save' }}
          </ui-button>
        </template>
      </ui-dialog>
    `})},v={},y={args:{nodes:[],expanded:[],modelValue:null}},b={args:{modelValue:null}},x=[`Default`,`Empty`,`Interactive`],v.parameters={...v.parameters,docs:{...v.parameters?.docs,source:{originalSource:`{}`,...v.parameters?.docs?.source}}},y.parameters={...y.parameters,docs:{...y.parameters?.docs,source:{originalSource:`{
  args: {
    nodes: [],
    expanded: [],
    modelValue: null,
  },
}`,...y.parameters?.docs?.source}}},b.parameters={...b.parameters,docs:{...b.parameters?.docs,source:{originalSource:`{
  args: {
    modelValue: null,
  },
}`,...b.parameters?.docs?.source}}}})))()}S();export{v as Default,y as Empty,b as Interactive,x as __namedExportsOrder,_ as default};