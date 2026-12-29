import{n}from"./rolldown-runtime-Dxh6kD9_.js";import{n as e,t}from"./UiHeading-C2EOwLN_.js";import{n as r,t as i}from"./UiLink-DPXJT2Pd.js";import{n as a,t as o}from"./UiText-BrNf6QWs.js";import{n as s,t as c}from"./UiLogo-i6XS3Fj-.js";import{n as l,t as u}from"./UiFooter-DNF6VSO6.js";import{n as d,t as f}from"./UiHeader-8TX8rY2o.js";import{n as p,t as m}from"./UiPageLayout-D95MAQ4L.js";var h,g,_,v;function y(){return(y=n((()=>{l(),d(),e(),r(),s(),p(),a(),h={title:`Templates/Page Layout`,component:m,parameters:{layout:`fullscreen`,docs:{description:{component:`A full-height page template with a semantic main content region and optional header and footer slots.`}}},args:{mainId:`main-content`,title:`Documentation`,description:`Learn how to analyze CSS relationships, custom properties and style conflicts.`,showHeader:!0,showFooter:!0},argTypes:{mainId:{control:`text`,description:`Identifier of the main content region.`},title:{control:`text`,description:`Example page heading.`,table:{category:`Story`}},description:{control:`text`,description:`Example page content.`,table:{category:`Story`}},showHeader:{control:`boolean`,description:`Provide a site header through the header slot.`,table:{category:`Story`}},showFooter:{control:`boolean`,description:`Provide a site footer through the footer slot.`,table:{category:`Story`}}},render:n=>({components:{UiFooter:u,UiHeader:f,UiHeading:t,UiLink:i,UiLogo:c,UiPageLayout:m,UiText:o},setup:()=>({args:n}),template:`
      <ui-page-layout :main-id="args.mainId">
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
    `})},g={},_={args:{mainId:`standalone-content`,showHeader:!1,showFooter:!1}},v=[`Default`,`ContentOnly`],g.parameters={...g.parameters,docs:{...g.parameters?.docs,source:{originalSource:`{}`,...g.parameters?.docs?.source}}},_.parameters={..._.parameters,docs:{..._.parameters?.docs,source:{originalSource:`{
  args: {
    mainId: 'standalone-content',
    showHeader: false,
    showFooter: false,
  },
}`,..._.parameters?.docs?.source}}}})))()}y();export{_ as ContentOnly,g as Default,v as __namedExportsOrder,h as default};