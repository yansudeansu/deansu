import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{Ot as t,kt as n}from"./iframe-BXsZcH7b.js";import{n as r,t as i}from"./UiLink-CsS0Hzk5.js";import{n as a,t as o}from"./UiSidebar-CS7VBq5t.js";var s,c,l,u,d,f,p,m,h,g,_,v;function y(){return(y=e((()=>{t(),r(),a(),n(),{useArgs:s}=__STORYBOOK_MODULE_PREVIEW_API__,c=[{label:`Getting started`,links:[{href:`#introduction`,label:`Introduction`},{href:`#installation`,label:`Installation`}]},{label:`CLI`,links:[{href:`#analyzing-a-project`,label:`Analyzing a project`},{href:`#commands`,label:`Command reference`},{href:`#results`,label:`Reading results`}]},{label:`Guides`,links:[{href:`#class-usages`,label:`Class usages`},{href:`#custom-properties`,label:`Custom properties`},{href:`#style-conflicts`,label:`Style conflicts`}]}],l={title:`Organisms/Sidebar`,component:o,parameters:{layout:`centered`,docs:{description:{component:`Grouped secondary navigation with current-page highlighting and an optional custom link slot for application-specific routing.`}}},args:{groups:c,navigationLabel:`Documentation navigation`,currentHref:`#class-usages`,customLinks:!1},argTypes:{groups:{control:`object`},navigationLabel:{control:`text`},currentHref:{control:`text`,description:`Destination of the current page.`},customLinks:{control:`boolean`,description:`Use a custom link slot to demonstrate interactive navigation state.`,table:{category:`Story`}}},render:e=>{let[,t]=s();function n(e){t({currentHref:e})}return{components:{UiLink:i,UiSidebar:o},setup:()=>({args:e,selectLink:n}),template:`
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
      `}}},u={},d={args:{currentHref:``}},f={args:{groups:[{label:`Guides`,links:[{href:`#class-usages`,label:`Class usages`},{href:`#custom-properties`,label:`Custom properties`},{href:`#style-conflicts`,label:`Style conflicts`}]}]}},p={args:{customLinks:!0}},m=[...c.map(e=>({...e,collapsible:!0})),{label:`@deansu/node`,collapsible:!0,links:[{href:`#node`,label:`Overview`}]},{label:`@deansu/contracts`,collapsible:!0,links:[{href:`#contracts`,label:`Overview`}]}],h={args:{groups:m,customLinks:!0}},g={args:{groups:m,currentHref:``,customLinks:!0}},_={args:{groups:m,currentHref:`#node`,customLinks:!0}},v=[`Default`,`NoCurrentPage`,`SingleGroup`,`CustomNavigation`,`CollapsibleGroups`,`CollapsedGroups`,`ActiveDirectLink`],u.parameters={...u.parameters,docs:{...u.parameters?.docs,source:{originalSource:`{}`,...u.parameters?.docs?.source}}},d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{
  args: {
    currentHref: '',
  },
}`,...d.parameters?.docs?.source}}},f.parameters={...f.parameters,docs:{...f.parameters?.docs,source:{originalSource:`{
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
}`,...f.parameters?.docs?.source}}},p.parameters={...p.parameters,docs:{...p.parameters?.docs,source:{originalSource:`{
  args: {
    customLinks: true,
  },
}`,...p.parameters?.docs?.source}}},h.parameters={...h.parameters,docs:{...h.parameters?.docs,source:{originalSource:`{
  args: {
    groups: packageGroups,
    customLinks: true,
  },
}`,...h.parameters?.docs?.source}}},g.parameters={...g.parameters,docs:{...g.parameters?.docs,source:{originalSource:`{
  args: {
    groups: packageGroups,
    currentHref: '',
    customLinks: true,
  },
}`,...g.parameters?.docs?.source}}},_.parameters={..._.parameters,docs:{..._.parameters?.docs,source:{originalSource:`{
  args: {
    groups: packageGroups,
    currentHref: '#node',
    customLinks: true,
  },
}`,..._.parameters?.docs?.source}}}})))()}y();export{_ as ActiveDirectLink,g as CollapsedGroups,h as CollapsibleGroups,p as CustomNavigation,u as Default,d as NoCurrentPage,f as SingleGroup,v as __namedExportsOrder,l as default};