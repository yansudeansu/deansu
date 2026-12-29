import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{n as t,t as n}from"./UiSeverityIndicator-jdjScbdl.js";var r,i,a,o,s,c,l,u,d,f;function p(){return(p=e((()=>{t(),r={title:`Atoms/Severity Indicator`,component:n,parameters:{layout:`centered`},args:{severity:`warning`,label:`Warning`}},i={args:{severity:`error`,label:`Error`}},a={},o={args:{severity:`info`,label:`Information`}},s={args:{severity:`hint`,label:`Hint`}},c={args:{severity:`warning`,label:`2 warnings`,variant:`count`,count:2}},l={render:()=>({components:{UiSeverityIndicator:n},template:`
      <div>
        <div><ui-severity-indicator severity="error" label="Error" /></div>
        <div><ui-severity-indicator severity="warning" label="Warning" /></div>
        <div><ui-severity-indicator severity="info" label="Information" /></div>
        <div><ui-severity-indicator severity="hint" label="Hint" /></div>
      </div>
    `})},u={args:{variant:`icon`}},d={render:()=>({components:{UiSeverityIndicator:n},template:`
      <div class="severity-indicator-story__summary">
        <ui-severity-indicator severity="error" variant="count" :count="0" label="0 errors" />
        <ui-severity-indicator severity="warning" variant="count" :count="2" label="2 warnings" />
        <ui-severity-indicator severity="info" variant="count" :count="1" label="1 informational finding" />
        <ui-severity-indicator severity="hint" variant="count" :count="0" label="0 hints" />
      </div>
    `})},f=[`Error`,`Warning`,`Information`,`Hint`,`Count`,`AllSeverities`,`IconOnly`,`CompactSummary`],i.parameters={...i.parameters,docs:{...i.parameters?.docs,source:{originalSource:`{
  args: {
    severity: 'error',
    label: 'Error',
  },
}`,...i.parameters?.docs?.source}}},a.parameters={...a.parameters,docs:{...a.parameters?.docs,source:{originalSource:`{}`,...a.parameters?.docs?.source}}},o.parameters={...o.parameters,docs:{...o.parameters?.docs,source:{originalSource:`{
  args: {
    severity: 'info',
    label: 'Information',
  },
}`,...o.parameters?.docs?.source}}},s.parameters={...s.parameters,docs:{...s.parameters?.docs,source:{originalSource:`{
  args: {
    severity: 'hint',
    label: 'Hint',
  },
}`,...s.parameters?.docs?.source}}},c.parameters={...c.parameters,docs:{...c.parameters?.docs,source:{originalSource:`{
  args: {
    severity: 'warning',
    label: '2 warnings',
    variant: 'count',
    count: 2,
  },
}`,...c.parameters?.docs?.source}}},l.parameters={...l.parameters,docs:{...l.parameters?.docs,source:{originalSource:`{
  render: () => ({
    components: { UiSeverityIndicator },
    template: \`
      <div>
        <div><ui-severity-indicator severity="error" label="Error" /></div>
        <div><ui-severity-indicator severity="warning" label="Warning" /></div>
        <div><ui-severity-indicator severity="info" label="Information" /></div>
        <div><ui-severity-indicator severity="hint" label="Hint" /></div>
      </div>
    \`,
  }),
}`,...l.parameters?.docs?.source}}},u.parameters={...u.parameters,docs:{...u.parameters?.docs,source:{originalSource:`{
  args: {
    variant: 'icon',
  },
}`,...u.parameters?.docs?.source}}},d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{
  render: () => ({
    components: { UiSeverityIndicator },
    template: \`
      <div class="severity-indicator-story__summary">
        <ui-severity-indicator severity="error" variant="count" :count="0" label="0 errors" />
        <ui-severity-indicator severity="warning" variant="count" :count="2" label="2 warnings" />
        <ui-severity-indicator severity="info" variant="count" :count="1" label="1 informational finding" />
        <ui-severity-indicator severity="hint" variant="count" :count="0" label="0 hints" />
      </div>
    \`,
  }),
}`,...d.parameters?.docs?.source}}}})))()}p();export{l as AllSeverities,d as CompactSummary,c as Count,i as Error,s as Hint,u as IconOnly,o as Information,a as Warning,f as __namedExportsOrder,r as default};