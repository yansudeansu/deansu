import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{n as t,t as n}from"./UiText-BTpbhvZE.js";import{n as r,t as i}from"./UiCodeBlock-Bge3hf_C.js";var a,o,s,c,l,u,d,f,p,m,h;function g(){return(g=e((()=>{r(),t(),a=`.button {
  padding: 8px 16px;
  color: var(--deansu-color-primary);
}`,o=[{text:`/* Shared button styles */
`,kind:`comment`},{text:`.button`,kind:`selector`},{text:` {
`,kind:`punctuation`},{text:`  padding`,kind:`property`},{text:`: `,kind:`punctuation`},{text:`8px 16px`,kind:`number`},{text:`;
`,kind:`punctuation`},{text:`  color`,kind:`property`},{text:`: `,kind:`punctuation`},{text:`var`,kind:`function`},{text:`(`,kind:`punctuation`},{text:`--deansu-color-primary`,kind:`variable`},{text:`);
}`,kind:`punctuation`}],s=[{text:`<`,kind:`punctuation`},{text:`button`,kind:`keyword`},{text:` class`,kind:`property`},{text:`=`,kind:`operator`},{text:`"button"`,kind:`string`},{text:`>`,kind:`punctuation`},{text:`Save`},{text:`</`,kind:`punctuation`},{text:`button`,kind:`keyword`},{text:`>`,kind:`punctuation`}],c={title:`Molecules/Code Block`,component:i,parameters:{layout:`padded`,docs:{description:{component:`Displays plain or pre-tokenized source code with an optional filename and footer. Syntax highlighting is supplied by the consumer and follows the active theme.`}}},args:{source:a,embedded:!1,footerContent:``},argTypes:{source:{control:`text`,description:`Plain source text or an array of syntax tokens.`},filename:{control:`text`,description:`Optional filename displayed above the source.`},embedded:{control:`boolean`,description:`Remove the outer border and use more compact spacing.`},footerContent:{control:`text`,description:`Example content supplied through the footer slot.`,table:{category:`Story`}}},render:e=>({components:{UiCodeBlock:i,UiText:n},setup:()=>({args:e}),template:`
      <ui-code-block
        :source="args.source"
        :filename="args.filename"
        :embedded="args.embedded"
      >
        <template v-if="args.footerContent" #footer>
          <ui-text variant="label" tone="secondary">
            {{ args.footerContent }}
          </ui-text>
        </template>
      </ui-code-block>
    `})},l={},u={args:{filename:`button.css`}},d={args:{source:o,filename:`button.css`},argTypes:{source:{control:`object`}}},f={args:{source:s,filename:`index.html`},argTypes:{source:{control:`object`}}},p={args:{source:o,filename:`button.css`,footerContent:`The primary color resolves from the active theme.`},argTypes:{source:{control:`object`}}},m={args:{source:s,filename:`index.html`,embedded:!0},argTypes:{source:{control:`object`}}},h=[`Plain`,`WithFilename`,`HighlightedCSS`,`HighlightedHTML`,`WithFooter`,`Embedded`],l.parameters={...l.parameters,docs:{...l.parameters?.docs,source:{originalSource:`{}`,...l.parameters?.docs?.source}}},u.parameters={...u.parameters,docs:{...u.parameters?.docs,source:{originalSource:`{
  args: {
    filename: 'button.css',
  },
}`,...u.parameters?.docs?.source}}},d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{
  args: {
    source: cssTokens,
    filename: 'button.css',
  },
  argTypes: {
    source: {
      control: 'object',
    },
  },
}`,...d.parameters?.docs?.source}}},f.parameters={...f.parameters,docs:{...f.parameters?.docs,source:{originalSource:`{
  args: {
    source: htmlTokens,
    filename: 'index.html',
  },
  argTypes: {
    source: {
      control: 'object',
    },
  },
}`,...f.parameters?.docs?.source}}},p.parameters={...p.parameters,docs:{...p.parameters?.docs,source:{originalSource:`{
  args: {
    source: cssTokens,
    filename: 'button.css',
    footerContent: 'The primary color resolves from the active theme.',
  },
  argTypes: {
    source: {
      control: 'object',
    },
  },
}`,...p.parameters?.docs?.source}}},m.parameters={...m.parameters,docs:{...m.parameters?.docs,source:{originalSource:`{
  args: {
    source: htmlTokens,
    filename: 'index.html',
    embedded: true,
  },
  argTypes: {
    source: {
      control: 'object',
    },
  },
}`,...m.parameters?.docs?.source}}}})))()}g();export{m as Embedded,d as HighlightedCSS,f as HighlightedHTML,l as Plain,u as WithFilename,p as WithFooter,h as __namedExportsOrder,c as default};