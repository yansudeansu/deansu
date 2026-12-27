---
title: 'Attribute value normalization'
label: 'Attribute value normalization'
description: 'Decode HTML attribute values using HTML character reference and normalization rules.'
keywords:
  - 'attribute values'
  - 'HTML entities'
  - 'character references'
  - 'normalization'
  - 'mapAttributeValue'
---

The `mapAttributeValue` function normalizes authored HTML
attribute values while retaining their original source ranges.

Pass the original attribute value without surrounding quotation
marks or the attribute name.

## Supported normalization

| Feature                       | Behavior                                                     |
| ----------------------------- | ------------------------------------------------------------ |
| Named character references    | Decode using HTML attribute context rules.                   |
| Numeric character references  | Decode using HTML character reference rules.                 |
| CRLF and CR                   | Normalize to LF.                                             |
| Null characters               | Replace with the Unicode replacement character.              |
| Literal characters            | Preserve their corresponding source ranges.                  |
| Multi-unit decoded characters | Preserve the complete originating character reference range. |

The utility does not require a browser DOM or framework parser.

See [source mapping](/docs/packages/adapter-utils/source-mapping)
for interpreting the returned source ranges.
