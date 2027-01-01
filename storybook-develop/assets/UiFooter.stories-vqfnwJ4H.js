import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{Mt as t,jt as n}from"./iframe-DSKNY26s.js";import{n as r,t as i}from"./UiLink-Bn7nlhnQ.js";import{n as a,t as o}from"./UiText-D_aatlJk.js";import{n as s,t as c}from"./UiThemeSwitcher-BtMroSUu.js";import{n as l,t as u}from"./UiFooter-CCexBHLN.js";var d,f,p,m,h,g;function _(){return(_=e((()=>{n(),l(),r(),a(),s(),t(),{useArgs:d}=__STORYBOOK_MODULE_PREVIEW_API__,f={title:`Organisms/Footer`,component:u,parameters:{layout:`fullscreen`,docs:{description:{component:`A responsive site footer with content, optional navigation and optional actions slots.`}}},args:{content:`© 2026 yansudeansu`,showActions:!1,showLinks:!1,theme:`system`},argTypes:{content:{control:`text`,description:`Example content provided through the default slot.`,table:{category:`Story`}},showActions:{control:`boolean`,description:`Provide a theme switcher through the actions slot.`,table:{category:`Story`}},showLinks:{control:`boolean`,description:`Provide project resource links through the navigation slot.`,table:{category:`Story`}},theme:{control:`inline-radio`,options:[`light`,`system`,`dark`],description:`Selected preference in the example theme switcher.`,table:{category:`Story`}}},render:e=>{let[,t]=d();function n(e){t({theme:e})}return{components:{UiFooter:u,UiLink:i,UiText:o,UiThemeSwitcher:c},setup:()=>({args:e,updateTheme:n}),template:`
        <ui-footer>
          <ui-text as="span" variant="label" tone="muted">
            {{ args.content }}
          </ui-text>

          <ui-text as="span" variant="label">
            <ui-link
              href="https://opensource.org/license/MIT"
              target="_blank"
              rel="noopener noreferrer"
            >
              MIT License
            </ui-link>
          </ui-text>

          <template v-if="args.showLinks" #navigation>
            <ui-link
              href="https://github.com/yansudeansu/deansu"
              target="_blank"
              rel="noopener noreferrer"
            >
              GitHub
            </ui-link>

            <ui-link
              href="https://yansudeansu.github.io/deansu/storybook/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Storybook
            </ui-link>
          </template>

          <template v-if="args.showActions" #actions>
            <ui-text
              v-if="args.showLinks"
              as="span"
              variant="label"
              tone="muted"
              aria-hidden="true"
            >
              Appearance
            </ui-text>

            <ui-theme-switcher
              :model-value="args.theme"
              :label="args.showLinks ? 'Appearance' : 'Theme'"
              @update:model-value="updateTheme"
            />
          </template>
        </ui-footer>
      `}}},p={},m={args:{showActions:!0}},h={args:{showActions:!0,showLinks:!0}},g=[`Default`,`WithActions`,`Complete`],p.parameters={...p.parameters,docs:{...p.parameters?.docs,source:{originalSource:`{}`,...p.parameters?.docs?.source}}},m.parameters={...m.parameters,docs:{...m.parameters?.docs,source:{originalSource:`{
  args: {
    showActions: true,
  },
}`,...m.parameters?.docs?.source}}},h.parameters={...h.parameters,docs:{...h.parameters?.docs,source:{originalSource:`{
  args: {
    showActions: true,
    showLinks: true,
  },
}`,...h.parameters?.docs?.source}}}})))()}_();export{h as Complete,p as Default,m as WithActions,g as __namedExportsOrder,f as default};