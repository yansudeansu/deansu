import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{Et as t,Tt as n}from"./iframe-DVVNLmPN.js";import{n as r,t as i}from"./UiLink-BE7X6FrI.js";import{n as a,t as o}from"./UiSidebar-BVRnxD8m.js";var s,c,l,u,d,f,p;function m(){return(m=e((()=>{n(),r(),a(),t(),{useArgs:s}=__STORYBOOK_MODULE_PREVIEW_API__,c={title:`Organisms/Sidebar`,component:o,parameters:{layout:`centered`,docs:{description:{component:`Grouped secondary navigation with current-page highlighting and an optional custom link slot for application-specific routing.`}}},args:{groups:[{label:`Getting started`,links:[{href:`#introduction`,label:`Introduction`},{href:`#installation`,label:`Installation`}]},{label:`CLI`,links:[{href:`#analyzing-a-project`,label:`Analyzing a project`},{href:`#commands`,label:`Command reference`},{href:`#results`,label:`Reading results`}]},{label:`Guides`,links:[{href:`#class-usages`,label:`Class usages`},{href:`#custom-properties`,label:`Custom properties`},{href:`#style-conflicts`,label:`Style conflicts`}]}],navigationLabel:`Documentation navigation`,currentHref:`#class-usages`,customLinks:!1},argTypes:{groups:{control:`object`},navigationLabel:{control:`text`},currentHref:{control:`text`,description:`Destination of the current page.`},customLinks:{control:`boolean`,description:`Use a custom link slot to demonstrate interactive navigation state.`,table:{category:`Story`}}},render:e=>{let[,t]=s();function n(e){t({currentHref:e})}return{components:{UiLink:i,UiSidebar:o},setup:()=>({args:e,selectLink:n}),template:`
        <ui-sidebar
          :groups="args.groups"
          :navigation-label="args.navigationLabel"
          :current-href="args.currentHref"
        >
          <template v-if="args.customLinks" #link="{ link, current }">
            <ui-link
              :href="link.href"
              :aria-current="current ? 'page' : undefined"
              @click.prevent="selectLink(link.href)"
            >
              {{ link.label }}
            </ui-link>
          </template>
        </ui-sidebar>
      `}}},l={},u={args:{currentHref:``}},d={args:{groups:[{label:`Guides`,links:[{href:`#class-usages`,label:`Class usages`},{href:`#custom-properties`,label:`Custom properties`},{href:`#style-conflicts`,label:`Style conflicts`}]}]}},f={args:{customLinks:!0}},p=[`Default`,`NoCurrentPage`,`SingleGroup`,`CustomNavigation`],l.parameters={...l.parameters,docs:{...l.parameters?.docs,source:{originalSource:`{}`,...l.parameters?.docs?.source}}},u.parameters={...u.parameters,docs:{...u.parameters?.docs,source:{originalSource:`{
  args: {
    currentHref: '',
  },
}`,...u.parameters?.docs?.source}}},d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{
  args: {
    groups: [
      {
        label: 'Guides',
        links: [
          { href: '#class-usages', label: 'Class usages' },
          { href: '#custom-properties', label: 'Custom properties' },
          { href: '#style-conflicts', label: 'Style conflicts' },
        ],
      },
    ],
  },
}`,...d.parameters?.docs?.source}}},f.parameters={...f.parameters,docs:{...f.parameters?.docs,source:{originalSource:`{
  args: {
    customLinks: true,
  },
}`,...f.parameters?.docs?.source}}}})))()}m();export{f as CustomNavigation,l as Default,u as NoCurrentPage,d as SingleGroup,p as __namedExportsOrder,c as default};