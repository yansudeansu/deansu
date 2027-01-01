import{n}from"./rolldown-runtime-Dxh6kD9_.js";import{F,G as e,J as r,Mt as i,Q as a,W as o,at as s,jt as c,st as l,ut as u}from"./iframe-ae5eoWIj.js";import{n as d,t}from"./_plugin-vue_export-helper-QMStJ3T7.js";import{n as p,t as m}from"./UiHeading-B0yPHYvZ.js";import{n as h,t as g}from"./UiLink-OOq2isu3.js";import{n as _,t as v}from"./UiText-itmSTeD_.js";import{n as y,t as b}from"./UiCodeBlock-DtnJoFFg.js";import{n as x,t as S}from"./UiSidebar-Buj30wuk.js";import{n as C,t as w}from"./UiPageLayout-BN8yyxna.js";var T,E,D,O,k;function A(){return(A=n((()=>{F(),T={class:`ui-sidebar-layout`},E={class:`ui-sidebar-layout__sidebar`},D={class:`ui-sidebar-layout__sidebar-content`},O={class:`ui-sidebar-layout__content`},k=a({__name:`UiSidebarLayout`,setup(n){return(n,F)=>(s(),r(`div`,T,[e(`div`,E,[e(`div`,D,[l(n.$slots,`sidebar`,{},void 0,!0)])]),e(`div`,O,[l(n.$slots,`default`,{},void 0,!0)])]))}})})))()}var j;function M(){return(M=n((()=>{A(),d(),j=t(k,[[`__scopeId`,`data-v-9009d88d`]])})))()}var N,P,f,I,L,R,z;function B(){return(B=n((()=>{c(),y(),p(),h(),C(),x(),M(),_(),F(),i(),{useArgs:N}=__STORYBOOK_MODULE_PREVIEW_API__,P=[{href:`#class-usages`,label:`Class usages`,title:`Finding class usages`,description:`CSS classes are often defined in one file and referenced throughout a project. Deansu helps you discover those relationships.`,examples:[{title:`Class definition`,filename:`button.css`,source:`.button {
  padding: 8px 16px;
}`},{title:`Class reference`,filename:`index.html`,source:`<button class="button">Save</button>`},{title:`Another reference`,filename:`settings.html`,source:`<button class="button">Update settings</button>`},{title:`Analyze the project`,filename:`Shell`,source:`deansu analyze .`}]},{href:`#custom-properties`,label:`Custom properties`,title:`Tracing custom properties`,description:`Custom properties can be defined in one stylesheet and referenced throughout a project.`,examples:[{title:`Property definition`,filename:`tokens.css`,source:`:root {
  --color-primary: #195fa3;
}`},{title:`Property reference`,filename:`button.css`,source:`.button {
  color: var(--color-primary);
}`}]},{href:`#style-conflicts`,label:`Style conflicts`,title:`Investigating style conflicts`,description:`Examine potentially conflicting style declarations and their source evidence.`,examples:[{title:`Base declaration`,filename:`button.css`,source:`.button {
  color: #64748b;
}`},{title:`More specific declaration`,filename:`theme.css`,source:`.button.primary {
  color: #195fa3;
}`}]}],f=[{label:`Guides`,links:P.map(({href:n,label:F})=>({href:n,label:F}))}],I={title:`Templates/Sidebar Layout`,component:j,parameters:{layout:`fullscreen`,docs:{description:{component:`A responsive two-column template with a sticky sidebar and flexible content region. The sidebar moves above the content on smaller screens.`}}},args:{currentHref:`#class-usages`,showExamples:!0},argTypes:{currentHref:{control:`select`,options:P.map(n=>n.href),description:`Selected documentation article in the example.`,table:{category:`Story`}},showExamples:{control:`boolean`,description:`Include code examples to demonstrate longer page content.`,table:{category:`Story`}}},render:n=>{let[,F]=N();function e(n){F({currentHref:n})}return{components:{UiCodeBlock:b,UiHeading:m,UiLink:g,UiPageLayout:w,UiSidebar:S,UiSidebarLayout:j,UiText:v},setup(){let F=u(),r=o(()=>P.find(F=>F.href===n.currentHref)??P[0]);return{args:n,groups:f,mainId:F,article:r,selectArticle:e}},template:`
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