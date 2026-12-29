import{n}from"./rolldown-runtime-Dxh6kD9_.js";import{n as e,t}from"./UiLink-DPXJT2Pd.js";var r,i,a,o;function s(){return(s=n((()=>{e(),r={title:`Atoms/Link`,component:t,parameters:{layout:`centered`,docs:{description:{component:`A native anchor for navigation, available as a text link or a prominent primary link. Use a button instead when triggering an action.`}}},args:{content:`View on GitHub`,href:`https://github.com/yansudeansu/deansu`,variant:`text`},argTypes:{content:{control:`text`,description:`Content of the default slot.`,table:{category:`Story`}},href:{control:`text`},variant:{control:`inline-radio`,options:[`text`,`primary`]}},render:n=>({components:{UiLink:t},setup:()=>({args:n}),template:`
      <ui-link
        :href="args.href"
        :variant="args.variant"
        target="_blank"
        rel="noopener noreferrer"
      >
        {{ args.content }}
      </ui-link>
    `})},i={},a={args:{variant:`primary`}},o=[`Text`,`Primary`],i.parameters={...i.parameters,docs:{...i.parameters?.docs,source:{originalSource:`{}`,...i.parameters?.docs?.source}}},a.parameters={...a.parameters,docs:{...a.parameters?.docs,source:{originalSource:`{
  args: {
    variant: 'primary',
  },
}`,...a.parameters?.docs?.source}}}})))()}s();export{a as Primary,i as Text,o as __namedExportsOrder,r as default};