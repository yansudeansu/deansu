---
title: Documentation
label: Introduction
description: Learn what Deansu can help you discover about CSS across your projects.
keywords:
  - getting started
  - overview
  - CSS intelligence
  - static analysis
  - supported languages
  - supported frameworks
  - CSS debugging
  - HTML
  - CSS
---

Deansu is an open-source CSS intelligence toolkit that helps you understand
how styles are connected across your projects.

## What can Deansu help you with?

- Discover where CSS classes are defined and referenced.
- Trace custom property references and their dependencies.
- Identify potential style conflicts.
- Find the source locations associated with analysis findings.

## Getting started

You can analyze a local project using the Deansu command-line interface.
The CLI provides a human-readable report and can also produce structured
JSON output for use in other tools.

## Supported languages

The current CLI supports HTML and CSS source files.

Support for additional frameworks, styling technologies and editor
integrations will be introduced as Deansu develops.

## Understanding the results

Deansu currently performs static source analysis. Its findings help you
investigate your styles without requiring your application to run.

A potential conflict is not necessarily a confirmed styling problem,
and a discovered class relationship does not guarantee that a selector
matches an element at runtime.
