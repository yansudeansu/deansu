<template>
  <section class="hero">
    <div class="hero-content">
      <h1>Understand your CSS.</h1>

      <p class="hero-description">
        Cross-framework CSS intelligence for developers. Discover style relationships, trace
        dependencies and identify potential conflicts across your project.
      </p>

      <a class="source-link" href="https://github.com/yansudeansu/deansu"> View on GitHub </a>
    </div>

    <figure class="analysis-preview">
      <figcaption class="preview-header">
        <span>styles.css</span>
      </figcaption>

      <pre><code><span class="syntax-selector">:root</span> {
  <span class="syntax-variable">--brand</span>: #195fa3;
  <span class="syntax-variable">--button-color</span>: <span class="syntax-function">var</span>(<span class="syntax-variable">--brand</span>);
}

<span class="syntax-selector">.button</span> {
  <span class="syntax-property">color</span>: <span class="syntax-function">var</span>(<span class="syntax-variable">--button-color</span>);
}</code></pre>

      <div class="preview-result">
        <p class="preview-result-label">Custom property dependency</p>
        <p class="dependency-chain">
          <code>color</code>
          &rarr;
          <code>--button-color</code>
          &rarr;
          <code>--brand</code>
        </p>
      </div>
    </figure>
  </section>

  <section class="capabilities" aria-labelledby="capabilities-heading">
    <h2 id="capabilities-heading">See how styles connect.</h2>

    <ul class="capability-list">
      <li>
        <h3>Class relationships</h3>
        <p>Discover class definitions and their references across source documents.</p>
      </li>
      <li>
        <h3>Custom properties</h3>
        <p>Trace variable references, dependencies and potential unresolved values.</p>
      </li>
      <li>
        <h3>Style conflicts</h3>
        <p>Identify potentially conflicting declarations and examine their source evidence.</p>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.hero {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  align-items: center;
  gap: var(--deansu-space-48);
  padding-block: var(--deansu-space-32);
}

.hero-content {
  max-width: var(--deansu-layout-reading-width);
}

.hero h1 {
  font-size: clamp(var(--deansu-font-size-h1), 5vw, var(--deansu-font-size-display));
}

.hero-description {
  margin: 0 0 var(--deansu-space-32);
  color: var(--deansu-color-text-secondary);
  font-size: var(--deansu-font-size-lead);
}

.source-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: var(--deansu-control-height-lg);
  padding-inline: var(--deansu-space-24);
  border-radius: var(--deansu-radius-md);
  background-color: var(--deansu-color-primary);
  color: var(--deansu-color-on-primary);
  font-size: var(--deansu-font-size-label);
  font-weight: var(--deansu-font-weight-semibold);
  text-decoration: none;
  transition: background-color var(--deansu-duration-fast) var(--deansu-easing-standard);
}

.source-link:hover {
  background-color: var(--deansu-color-primary-hover);
  color: var(--deansu-color-on-primary);
}

.source-link:active {
  background-color: var(--deansu-color-primary-active);
}

.analysis-preview {
  min-width: 0;
  margin: 0;
  overflow: hidden;
  border: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
  border-radius: var(--deansu-radius-lg);
  background-color: var(--deansu-color-surface);
}

.preview-header {
  padding: var(--deansu-space-12) var(--deansu-space-20);
  border-bottom: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
  color: var(--deansu-color-text-muted);
  font-family: var(--deansu-font-family-code);
  font-size: var(--deansu-font-size-code);
}

.analysis-preview pre {
  margin: 0;
  padding: var(--deansu-space-24);
  overflow-x: auto;
  background-color: var(--deansu-color-code-background);
  color: var(--deansu-color-syntax-plain);
  font-family: var(--deansu-font-family-code);
  font-size: var(--deansu-font-size-code);
  line-height: var(--deansu-line-height-relaxed);
}

.analysis-preview code {
  font-family: var(--deansu-font-family-code);
}

.syntax-selector {
  color: var(--deansu-color-syntax-selector);
}

.syntax-variable {
  color: var(--deansu-color-syntax-variable);
}

.syntax-function {
  color: var(--deansu-color-syntax-function);
}

.syntax-property {
  color: var(--deansu-color-syntax-property);
}

.preview-result {
  padding: var(--deansu-space-20);
  border-top: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
}

.preview-result-label {
  margin: 0 0 var(--deansu-space-8);
  color: var(--deansu-color-text-secondary);
  font-size: var(--deansu-font-size-label);
  font-weight: var(--deansu-font-weight-medium);
}

.dependency-chain {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--deansu-space-8);
  margin: 0;
  color: var(--deansu-color-primary-text);
  font-size: var(--deansu-font-size-code);
}

.capabilities {
  margin-top: var(--deansu-layout-section-gap);
  padding-top: var(--deansu-space-40);
  border-top: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
}

.capability-list {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--deansu-space-32);
  margin: var(--deansu-space-32) 0 0;
  padding: 0;
  list-style: none;
}

.capability-list h3 {
  font-size: var(--deansu-font-size-h4);
}

.capability-list p {
  margin: 0;
  color: var(--deansu-color-text-secondary);
}

@media (max-width: 56rem) {
  .hero {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--deansu-space-32);
    padding-block: 0;
  }
}

@media (max-width: 40rem) {
  .capability-list {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
