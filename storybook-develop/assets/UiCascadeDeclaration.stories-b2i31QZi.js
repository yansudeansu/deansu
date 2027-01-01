import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{n as t,t as n}from"./UiText-zCC_ZHQx.js";import{n as r,t as i}from"./UiSourceLocation-Cr_IKePW.js";import{n as a,t as o}from"./UiCascadeDeclaration-sPv3QOcU.js";var s,c,l,u,d,f,p;function m(){return(m=e((()=>{a(),r(),t(),s={title:`Molecules/Cascade Declaration`,component:o,args:{selector:`.card`,property:`padding`,value:`var(--card-spacing)`,reason:`Highest priority`,kind:`leading`,specificity:`0,1,0`,important:!1}},c={},l={args:{selector:`article`,value:`0`,reason:`Lower specificity`,kind:`lower`,specificity:`0,0,1`}},u={args:{selector:`.card:hover`,property:`color`,value:`inherit`,reason:`Conditional`,kind:`neutral`,specificity:`0,2,0`}},d={args:{important:!0,reason:`Important declaration`}},f={args:{property:`color`,value:`var(--card-color)`,reason:`Not evaluated`,kind:`neutral`},render:e=>({components:{UiCascadeDeclaration:o,UiSourceLocation:i,UiText:n},setup(){return{args:e}},template:`
      <div class="cascade-declaration-story">
        <ui-cascade-declaration v-bind="args">
          <template #context>
            <ui-text as="span" variant="caption" tone="secondary">
              Component-scoped CSS
            </ui-text>
          </template>

          <template #source>
            <ui-source-location label="Card.vue:13:3" />
          </template>
        </ui-cascade-declaration>
      </div>
    `})},p=[`Leading`,`Overridden`,`Conditional`,`Important`,`ComponentContext`],c.parameters={...c.parameters,docs:{...c.parameters?.docs,source:{originalSource:`{}`,...c.parameters?.docs?.source}}},l.parameters={...l.parameters,docs:{...l.parameters?.docs,source:{originalSource:`{
  args: {
    selector: 'article',
    value: '0',
    reason: 'Lower specificity',
    kind: 'lower',
    specificity: '0,0,1',
  },
}`,...l.parameters?.docs?.source}}},u.parameters={...u.parameters,docs:{...u.parameters?.docs,source:{originalSource:`{
  args: {
    selector: '.card:hover',
    property: 'color',
    value: 'inherit',
    reason: 'Conditional',
    kind: 'neutral',
    specificity: '0,2,0',
  },
}`,...u.parameters?.docs?.source}}},d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{
  args: {
    important: true,
    reason: 'Important declaration',
  },
}`,...d.parameters?.docs?.source}}},f.parameters={...f.parameters,docs:{...f.parameters?.docs,source:{originalSource:`{
  args: {
    property: 'color',
    value: 'var(--card-color)',
    reason: 'Not evaluated',
    kind: 'neutral',
  },
  render: (args) => ({
    components: {
      UiCascadeDeclaration,
      UiSourceLocation,
      UiText,
    },
    setup() {
      return { args }
    },
    template: \`
      <div class="cascade-declaration-story">
        <ui-cascade-declaration v-bind="args">
          <template #context>
            <ui-text as="span" variant="caption" tone="secondary">
              Component-scoped CSS
            </ui-text>
          </template>

          <template #source>
            <ui-source-location label="Card.vue:13:3" />
          </template>
        </ui-cascade-declaration>
      </div>
    \`,
  }),
}`,...f.parameters?.docs?.source}}}})))()}m();export{f as ComponentContext,u as Conditional,d as Important,c as Leading,l as Overridden,p as __namedExportsOrder,s as default};