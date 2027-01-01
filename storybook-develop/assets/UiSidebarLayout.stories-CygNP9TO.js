import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{F as t,G as n,J as r,Mt as i,Q as a,W as o,at as s,jt as c,st as l,ut as u}from"./iframe-DSKNY26s.js";import{n as d,t as f}from"./_plugin-vue_export-helper-BeaddzQ0.js";import{n as p,t as m}from"./UiHeading-Bohx4W0h.js";import{n as h,t as g}from"./UiLink-Bn7nlhnQ.js";import{n as _,t as v}from"./UiText-D_aatlJk.js";import{n as y,t as b}from"./UiCodeBlock-YStrOuSC.js";import{n as x,t as S}from"./UiSidebar-165gDt_w.js";import{n as C,t as w}from"./UiPageLayout-DD6TjzIF.js";var T,E,D,O,k;function A(){return(A=e((()=>{t(),T={class:`ui-sidebar-layout`},E={class:`ui-sidebar-layout__sidebar`},D={class:`ui-sidebar-layout__sidebar-content`},O={class:`ui-sidebar-layout__content`},k=a({__name:`UiSidebarLayout`,setup(e){return(e,t)=>(s(),r(`div`,T,[n(`div`,E,[n(`div`,D,[l(e.$slots,`sidebar`,{},void 0,!0)])]),n(`div`,O,[l(e.$slots,`default`,{},void 0,!0)])]))}})})))()}var j;function M(){return(M=e((()=>{A(),d(),j=f(k,[[`__scopeId`,`data-v-9009d88d`]])})))()}var N,P,F,I,L,R,z;function B(){return(B=e((()=>{c(),y(),p(),h(),C(),x(),M(),_(),t(),i(),{useArgs:N}=__STORYBOOK_MODULE_PREVIEW_API__,P=[{href:`#class-usages`,label:`Class usages`,title:`Finding class usages`,description:`CSS classes are often defined in one file and referenced throughout a project. Deansu helps you discover those relationships.`,examples:[{title:`Class definition`,filename:`button.css`,source:`.button {
  padding: 8px 16px;
}`},{title:`Class reference`,filename:`index.html`,source:`<button class="button">Save</button>`},{title:`Another reference`,filename:`settings.html`,source:`<button class="button">Update settings</button>`},{title:`Analyze the project`,filename:`Shell`,source:`deansu analyze .`}]},{href:`#custom-properties`,label:`Custom properties`,title:`Tracing custom properties`,description:`Custom properties can be defined in one stylesheet and referenced throughout a project.`,examples:[{title:`Property definition`,filename:`tokens.css`,source:`:root {
  --color-primary: #195fa3;
}`},{title:`Property reference`,filename:`button.css`,source:`.button {
  color: var(--color-primary);
}`}]},{href:`#style-conflicts`,label:`Style conflicts`,title:`Investigating style conflicts`,description:`Examine potentially conflicting style declarations and their source evidence.`,examples:[{title:`Base declaration`,filename:`button.css`,source:`.button {
  color: #64748b;
}`},{title:`More specific declaration`,filename:`theme.css`,source:`.button.primary {
  color: #195fa3;
}`}]}],F=[{label:`Guides`,links:P.map(({href:e,label:t})=>({href:e,label:t}))}],I={title:`Templates/Sidebar Layout`,component:j,parameters:{layout:`fullscreen`,docs:{description:{component:`A responsive two-column template with a sticky sidebar and flexible content region. The sidebar moves above the content on smaller screens.`}}},args:{currentHref:`#class-usages`,showExamples:!0},argTypes:{currentHref:{control:`select`,options:P.map(e=>e.href),description:`Selected documentation article in the example.`,table:{category:`Story`}},showExamples:{control:`boolean`,description:`Include code examples to demonstrate longer page content.`,table:{category:`Story`}}},render:e=>{let[,t]=N();function n(e){t({currentHref:e})}return{components:{UiCodeBlock:b,UiHeading:m,UiLink:g,UiPageLayout:w,UiSidebar:S,UiSidebarLayout:j,UiText:v},setup(){let t=u(),r=o(()=>P.find(t=>t.href===e.currentHref)??P[0]);return{args:e,groups:F,mainId:t,article:r,selectArticle:n}},template:`
        <ui-page-layout :main-id="mainId">
          <ui-sidebar-layout>
            <template #sidebar>
              <ui-sidebar
                :groups="groups"
                :current-href="args.currentHref"
                navigation-label="Documentation navigation"
              >
                <template #link="{ link, current }">
                  <ui-link
                    :href="link.href"
                    :aria-current="current ? 'page' : undefined"
                    @click.prevent="selectArticle(link.href)"
                  >
                    {{ link.label }}
                  </ui-link>
                </template>
              </ui-sidebar>
            </template>

            <article>
              <ui-heading :level="1">{{ article.title }}</ui-heading>
              <ui-text>{{ article.description }}</ui-text>

              <template v-if="args.showExamples">
                <section v-for="example in article.examples" :key="example.title">
                  <ui-heading :level="2">{{ example.title }}</ui-heading>
                  <ui-code-block
                    :source="example.source"
                    :filename="example.filename"
                  />
                </section>
              </template>
            </article>
          </ui-sidebar-layout>
        </ui-page-layout>
      `}}},L={},R={args:{showExamples:!1}},z=[`Documentation`,`ShortContent`],L.parameters={...L.parameters,docs:{...L.parameters?.docs,source:{originalSource:`{}`,...L.parameters?.docs?.source}}},R.parameters={...R.parameters,docs:{...R.parameters?.docs,source:{originalSource:`{
  args: {
    showExamples: false,
  },
}`,...R.parameters?.docs?.source}}}})))()}B();export{L as Documentation,R as ShortContent,z as __namedExportsOrder,I as default};