import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{n as t,t as n}from"./UiText-MCr9McF_.js";import{n as r,t as i}from"./UiFindingSection-CKp4AWz_.js";import{n as a,t as o}from"./UiSourceLocation-DgYESY11.js";import{n as s,t as c}from"./UiFindingGroup-Cw9P_SP2.js";var l,u,d,f,p;function m(){return(m=e((()=>{s(),r(),a(),t(),l={title:`Molecules/Finding Group`,component:c,args:{label:`.card`,summary:`2 def., 1 ref.`,open:!0,monospace:!0}},u={render:e=>({components:{UiFindingGroup:c,UiFindingSection:i,UiSourceLocation:o,UiText:n},setup(){return{args:e}},template:`
      <div class="finding-group-story">
        <ui-finding-group v-bind="args">
          <ui-finding-section label="Definitions" :count="2">
            <ui-source-location label="Card.vue:12:1">
              <template #context>Component-scoped CSS</template>
            </ui-source-location>

            <ui-source-location label="global.css:3:1">
              <template #context>Global CSS</template>
            </ui-source-location>
          </ui-finding-section>

          <ui-finding-section label="References" :count="1">
            <ui-source-location label="Card.vue:6:19" />
          </ui-finding-section>
        </ui-finding-group>
      </div>
    `})},d={args:{label:`--card-spacing`,summary:`1 def., 1 ref.`},render:e=>({components:{UiFindingGroup:c,UiFindingSection:i,UiSourceLocation:o,UiText:n},setup(){return{args:e}},template:`
      <div class="finding-group-story">
        <ui-finding-group v-bind="args">
          <ui-finding-section label="Definitions" :count="1">
            <ui-text variant="code">--card-spacing: 1rem;</ui-text>
            <ui-source-location label="tokens.css:2:3" />
          </ui-finding-section>

          <ui-finding-section label="References" :count="1">
            <ui-text variant="code">
              padding: var(--card-spacing);
            </ui-text>
            <ui-source-location label="global.css:4:3" />
          </ui-finding-section>
        </ui-finding-group>
      </div>
    `})},f={args:{label:`Card`,summary:`1 consumer`,monospace:!1},render:e=>({components:{UiFindingGroup:c,UiFindingSection:i,UiSourceLocation:o,UiText:n},setup(){return{args:e}},template:`
      <div class="finding-group-story">
        <ui-finding-group v-bind="args">
          <ui-finding-section label="Source">
            <ui-source-location label="src/Card.vue" read-only />
          </ui-finding-section>

          <ui-finding-section label="Consumed by" :count="1">
            <ui-source-location label="App.vue:7:3" />
          </ui-finding-section>

          <ui-finding-section label="Styling context">
            <ui-text variant="label">Component-scoped CSS</ui-text>
            <ui-source-location label="Card.vue:11:1" />
          </ui-finding-section>
        </ui-finding-group>
      </div>
    `})},p=[`Class`,`CustomProperty`,`Component`],u.parameters={...u.parameters,docs:{...u.parameters?.docs,source:{originalSource:`{
  render: (args) => ({
    components: {
      UiFindingGroup,
      UiFindingSection,
      UiSourceLocation,
      UiText,
    },
    setup() {
      return { args }
    },
    template: \`
      <div class="finding-group-story">
        <ui-finding-group v-bind="args">
          <ui-finding-section label="Definitions" :count="2">
            <ui-source-location label="Card.vue:12:1">
              <template #context>Component-scoped CSS</template>
            </ui-source-location>

            <ui-source-location label="global.css:3:1">
              <template #context>Global CSS</template>
            </ui-source-location>
          </ui-finding-section>

          <ui-finding-section label="References" :count="1">
            <ui-source-location label="Card.vue:6:19" />
          </ui-finding-section>
        </ui-finding-group>
      </div>
    \`,
  }),
}`,...u.parameters?.docs?.source}}},d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{
  args: {
    label: '--card-spacing',
    summary: '1 def., 1 ref.',
  },
  render: (args) => ({
    components: {
      UiFindingGroup,
      UiFindingSection,
      UiSourceLocation,
      UiText,
    },
    setup() {
      return { args }
    },
    template: \`
      <div class="finding-group-story">
        <ui-finding-group v-bind="args">
          <ui-finding-section label="Definitions" :count="1">
            <ui-text variant="code">--card-spacing: 1rem;</ui-text>
            <ui-source-location label="tokens.css:2:3" />
          </ui-finding-section>

          <ui-finding-section label="References" :count="1">
            <ui-text variant="code">
              padding: var(--card-spacing);
            </ui-text>
            <ui-source-location label="global.css:4:3" />
          </ui-finding-section>
        </ui-finding-group>
      </div>
    \`,
  }),
}`,...d.parameters?.docs?.source}}},f.parameters={...f.parameters,docs:{...f.parameters?.docs,source:{originalSource:`{
  args: {
    label: 'Card',
    summary: '1 consumer',
    monospace: false,
  },
  render: (args) => ({
    components: {
      UiFindingGroup,
      UiFindingSection,
      UiSourceLocation,
      UiText,
    },
    setup() {
      return { args }
    },
    template: \`
      <div class="finding-group-story">
        <ui-finding-group v-bind="args">
          <ui-finding-section label="Source">
            <ui-source-location label="src/Card.vue" read-only />
          </ui-finding-section>

          <ui-finding-section label="Consumed by" :count="1">
            <ui-source-location label="App.vue:7:3" />
          </ui-finding-section>

          <ui-finding-section label="Styling context">
            <ui-text variant="label">Component-scoped CSS</ui-text>
            <ui-source-location label="Card.vue:11:1" />
          </ui-finding-section>
        </ui-finding-group>
      </div>
    \`,
  }),
}`,...f.parameters?.docs?.source}}}})))()}m();export{u as Class,f as Component,d as CustomProperty,p as __namedExportsOrder,l as default};