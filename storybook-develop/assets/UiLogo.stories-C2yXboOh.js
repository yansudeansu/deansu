import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{n as t,t as n}from"./UiIcon-BbadEOdf.js";import{n as r,t as i}from"./UiLogo-BMuvNjT7.js";var a,o,s,c;function l(){return(l=e((()=>{t(),r(),a={title:`Molecules/Logo`,component:i,parameters:{layout:`centered`,docs:{description:{component:`A reusable wordmark with an optional decorative icon slot. Navigation behavior is supplied by the containing element.`}}},args:{name:`Deansu`,showIcon:!1},argTypes:{name:{control:`text`,description:`Visible brand name.`},showIcon:{control:`boolean`,description:`Supply an example icon through the icon slot.`,table:{category:`Story`}}},render:e=>({components:{UiIcon:n,UiLogo:i},setup:()=>({args:e}),template:`
      <ui-logo :name="args.name">
        <template v-if="args.showIcon" #icon>
          <ui-icon name="search" size="lg" />
        </template>
      </ui-logo>
    `})},o={},s={args:{name:`Style Explorer`,showIcon:!0}},c=[`Wordmark`,`WithIcon`],o.parameters={...o.parameters,docs:{...o.parameters?.docs,source:{originalSource:`{}`,...o.parameters?.docs?.source}}},s.parameters={...s.parameters,docs:{...s.parameters?.docs,source:{originalSource:`{
  args: {
    name: 'Style Explorer',
    showIcon: true,
  },
}`,...s.parameters?.docs?.source}}}})))()}l();export{s as WithIcon,o as Wordmark,c as __namedExportsOrder,a as default};