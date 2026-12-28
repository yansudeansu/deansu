---
title: 'Svelte template analysis'
label: 'Template analysis'
description: 'Discover authored Svelte template elements, dynamic attributes, class expressions and component ownership.'
keywords:
  - 'Svelte'
  - 'templates'
  - 'class directives'
  - 'class expressions'
  - 'dynamic attributes'
  - 'attribute spreads'
  - 'component ownership'
---

The Svelte adapter discovers authored template elements and
styling-related references from component source.

## Template elements

Native elements, component tags and supported Svelte special
elements are represented using the shared markup contracts.

Template analysis discovers elements within conditional blocks,
each blocks, await blocks, key blocks and snippet bodies.

```svelte
{#if available}
  <article class="card ready">Available</article>
{:else}
  <article class="card pending">Pending</article>
{/if}
```

Elements in both branches are discovered. The adapter does not
evaluate the condition or select a runtime branch.

## Attributes

Static attributes preserve their decoded values and original
source locations.

Supported expression attributes, shorthand attributes and spread
attributes are represented as dynamic attributes.

```svelte
<div id="status" title={description} {hidden} {...attributes}>
  Available
</div>
```

The `id` attribute is static. The `title` and `hidden` attributes
retain their authored expressions. The spread retains its
authored expression and source location.

## Class references

Class references distinguish statically discoverable class names,
possible class names and unresolved expressions.

```svelte
<div class="card" class:active={enabled}>
  <span class={ready ? 'ready' : 'pending'}>Status</span>
  <span class={additionalClasses}>Details</span>
</div>
```

| Reference           | Kind       |
| ------------------- | ---------- |
| `card`              | Static     |
| `active`            | Possible   |
| `ready`             | Possible   |
| `pending`           | Possible   |
| `additionalClasses` | Unresolved |

Each finding preserves its original source location.

Static references describe authored class values rather than
guaranteed runtime element presence.

## Class directives

Class directives contribute references to their authored
class names.

```svelte
<div class:active={enabled} class:visible={true}>
  Status
</div>
```

The `active` class is possible. The `visible` class is static.

Directives with statically false values do not contribute
class references.

## Class expressions

Supported expressions include string literals, template literals
with supported substitutions, string concatenation, arrays, object
literals, conditional expressions, logical expressions and supported
TypeScript expression wrappers.

```svelte
<div class={['card', 'surface', { active: enabled }]}>
  Status
</div>
```

Deansu discovers `card` and `surface` as static references
and `active` as a possible reference.

String composition can also preserve independently identifiable
class names.

```svelte
<div class={'card-' + 'active'}></div>
<div class={`card ${variant} active`}></div>
```

The first expression produces a static reference to `card-active`.
The second preserves static references to `card` and `active`,
together with an unresolved reference to `variant`.

Expressions requiring additional evaluation remain unresolved.

## Attribute spreads

Supported object literal spreads can contribute class references.

```svelte
<div {...{ class: 'card', title: description }}>
  Status
</div>
```

The `card` class is discovered without evaluating the unrelated
`title` expression.

Known class replacements are accounted for. Opaque spreads can
introduce uncertainty into preceding class references.

## Component ownership

Template elements and class references retain the declaring
component as their authored owner.

```svelte
<script>
  import StatusCard from './StatusCard.svelte'
</script>

<main class="dashboard">
  <StatusCard />
</main>
```

Deansu discovers the authored component declaration, the
`dashboard` class reference and a potential component reference
named `StatusCard`.

The potential component reference does not establish a resolved
component target or runtime component hierarchy.

See [shared markup contracts](/docs/packages/contracts/markup)
for the normalized markup representation.
