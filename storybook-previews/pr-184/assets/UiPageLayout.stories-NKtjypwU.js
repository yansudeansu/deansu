import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{n as t,t as n}from"./UiHeading-CAnJ06XX.js";import{n as r,t as i}from"./UiLink-BnmN58NA.js";import{n as a,t as o}from"./UiText-zCC_ZHQx.js";import{n as s,t as c}from"./UiLogo-OH-I6FUY.js";import{n as l,t as u}from"./UiFooter-CqjWqwiX.js";import{n as d,t as f}from"./UiHeader-D27auGj-.js";import{n as p,t as m}from"./UiPageLayout-BU1zxmFh.js";var h,g,_,v,y;function b(){return(b=e((()=>{l(),d(),t(),r(),s(),p(),a(),h={title:`Templates/Page Layout`,component:m,parameters:{layout:`fullscreen`,docs:{description:{component:`A full-height page template with a semantic main content region and optional header and footer slots.`}}},args:{mainId:`main-content`,contentWidth:`default`,title:`Documentation`,description:`Learn how to analyze CSS relationships, custom properties and style conflicts.`,showHeader:!0,showFooter:!0},argTypes:{contentWidth:{control:`select`,options:[`default`,`wide`],description:`Width of the main content region.`},mainId:{control:`text`,description:`Identifier of the main content region.`},title:{control:`text`,description:`Example page heading.`,table:{category:`Story`}},description:{control:`text`,description:`Example page content.`,table:{category:`Story`}},showHeader:{control:`boolean`,description:`Provide a site header through the header slot.`,table:{category:`Story`}},showFooter:{control:`boolean`,description:`Provide a site footer through the footer slot.`,table:{category:`Story`}}},render:e=>({components:{UiFooter:u,UiHeader:f,UiHeading:n,UiLink:i,UiLogo:c,UiPageLayout:m,UiText:o},setup:()=>({args:e}),template:`
      <ui-page-layout :main-id="args.mainId" :content-width="args.contentWidth">
        <template v-if="args.showHeader" #header>
          <ui-header
            :links="[
              {
                href: '#' + (args.mainId ?? 'main-content'),
                label: 'Documentation',
              },
            ]"
          >
            <template #logo>
              <ui-link
                href="https://deansu.jp"
                target="_blank"
                rel="noopener noreferrer"
              >
                <ui-logo name="Deansu" />
              </ui-link>
            </template>
          </ui-header>
        </template>

        <ui-heading :level="1">{{ args.title }}</ui-heading>
        <ui-text>{{ args.description }}</ui-text>

        <template v-if="args.showFooter" #footer>
          <ui-footer>
            <ui-text as="span" variant="label" tone="muted">
              Released under
              <ui-link
                href="https://opensource.org/license/MIT"
                target="_blank"
                rel="noopener noreferrer"
              >
                MIT
              </ui-link>
            </ui-text>
          </ui-footer>
        </template>
      </ui-page-layout>
    `})},g={},_={args:{mainId:`standalone-content`,showHeader:!1,showFooter:!1}},v={args:{contentWidth:`wide`,title:`Workspace`,description:`A wide content region for multi-panel tools and workspaces.`}},y=[`Default`,`ContentOnly`,`Wide`],g.parameters={...g.parameters,docs:{...g.parameters?.docs,source:{originalSource:`{}`,...g.parameters?.docs?.source}}},_.parameters={..._.parameters,docs:{..._.parameters?.docs,source:{originalSource:`{
  args: {
    mainId: 'standalone-content',
    showHeader: false,
    showFooter: false,
  },
}`,..._.parameters?.docs?.source}}},v.parameters={...v.parameters,docs:{...v.parameters?.docs,source:{originalSource:`{
  args: {
    contentWidth: 'wide',
    title: 'Workspace',
    description: 'A wide content region for multi-panel tools and workspaces.',
  },
}`,...v.parameters?.docs?.source}}}})))()}b();export{_ as ContentOnly,g as Default,v as Wide,y as __namedExportsOrder,h as default};