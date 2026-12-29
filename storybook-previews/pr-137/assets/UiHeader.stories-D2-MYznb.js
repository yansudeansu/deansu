import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{F as t,Mt as n,W as r,jt as i,yt as a}from"./iframe-CDWRA6-l.js";import{n as o,t as s}from"./UiLink-CM7NvXug.js";import{n as c,t as l}from"./UiText-MCr9McF_.js";import{n as u,t as d}from"./UiLogo-CLyWEx_R.js";import{n as f,t as p}from"./UiHeader-BsvuUWIw.js";import{a as m,i as h,n as g,r as _,t as v}from"./search-fixtures-BYooYaYm.js";var y,b,x,S,C,w,T,E;function D(){return(D=e((()=>{i(),f(),o(),u(),m(),c(),t(),_(),n(),{useArgs:y}=__STORYBOOK_MODULE_PREVIEW_API__,{fn:b}=__STORYBOOK_MODULE_TEST__,x={title:`Organisms/Header`,component:p,parameters:{layout:`fullscreen`,docs:{description:{component:`A responsive site header with primary navigation and optional logo, search, custom link and actions slots.`}}},args:{links:[{href:`#documentation`,label:`Documentation`},{href:`#playground`,label:`Playground`},{href:`#changelog`,label:`Changelog`}],navigationLabel:`Primary navigation`,showLogo:!0,showSearch:!1,showActions:!1,customLinks:!1,currentHref:`#documentation`,version:`v0.1.0`,onSearchSelect:b()},argTypes:{links:{control:`object`},navigationLabel:{control:`text`},showLogo:{control:`boolean`,table:{category:`Story`}},showSearch:{control:`boolean`,table:{category:`Story`}},showActions:{control:`boolean`,table:{category:`Story`}},customLinks:{control:`boolean`,description:`Use the link slot to provide an interactive current-page state.`,table:{category:`Story`}},currentHref:{control:`text`,description:`Current navigation destination in the example.`,table:{category:`Story`}},version:{control:`text`,description:`Example version displayed in the actions slot.`,table:{category:`Story`}},onSearchSelect:{control:!1,table:{category:`Story`}}},render:e=>{let[,t]=y();function n(e){t({currentHref:e})}return{components:{UiHeader:p,UiLink:s,UiLogo:d,UiSearch:h,UiText:l},setup(){let t=a(``);return{args:e,query:t,results:r(()=>g(v,t.value)),selectLink:n}},template:`
        <ui-header :links="args.links" :navigation-label="args.navigationLabel">
          <template v-if="args.showLogo" #logo>
            <ui-link
              href="https://deansu.jp"
              target="_blank"
              rel="noopener noreferrer"
            >
              <ui-logo name="Deansu" />
            </ui-link>
          </template>

          <template v-if="args.showSearch" #search>
            <ui-search
              v-model="query"
              :results="results"
              label="Search documentation"
              placeholder="Search docs..."
              @select="args.onSearchSelect"
            />
          </template>

          <template v-if="args.customLinks" #link="{ link }">
            <ui-link
              :href="link.href"
              :aria-current="link.href === args.currentHref ? 'page' : undefined"
              @click.prevent="selectLink(link.href)"
            >
              {{ link.label }}
            </ui-link>
          </template>

          <template v-if="args.showActions" #actions>
            <ui-text as="span" variant="code" tone="muted">
              {{ args.version }}
            </ui-text>
          </template>
        </ui-header>
      `}}},S={},C={args:{showSearch:!0}},w={args:{customLinks:!0}},T={args:{showSearch:!0,showActions:!0,customLinks:!0}},E=[`Default`,`WithSearch`,`CurrentPage`,`Complete`],S.parameters={...S.parameters,docs:{...S.parameters?.docs,source:{originalSource:`{}`,...S.parameters?.docs?.source}}},C.parameters={...C.parameters,docs:{...C.parameters?.docs,source:{originalSource:`{
  args: {
    showSearch: true,
  },
}`,...C.parameters?.docs?.source}}},w.parameters={...w.parameters,docs:{...w.parameters?.docs,source:{originalSource:`{
  args: {
    customLinks: true,
  },
}`,...w.parameters?.docs?.source}}},T.parameters={...T.parameters,docs:{...T.parameters?.docs,source:{originalSource:`{
  args: {
    showSearch: true,
    showActions: true,
    customLinks: true,
  },
}`,...T.parameters?.docs?.source}}}})))()}D();export{T as Complete,w as CurrentPage,S as Default,C as WithSearch,E as __namedExportsOrder,x as default};