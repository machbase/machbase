---
type: docs
title: '19.1.3 Function Dictionary'
weight: 30
toc: true
aliases:
  - /dbms-8.9/reference/sql/functions/
---

{{< dbms_since >}}

Built-in functions organized by category.

| Category | Description |
|----------|------|
| [Aggregate Functions](aggregation/) | COUNT, SUM, AVG, FIRST_NOT_NULL, LAST_NOT_NULL, ARG_MIN, ARG_MAX, KSUM, and NSUM |
| [Selection Window Functions / SUBSAMPLE](subsample/) | BOOL selection results of LTTB, MINMAX, M4, UNIFORM, CADENCE, and SDT |
| [Window/Series Functions](series/) | ROWNUM, SERIESNUM, OVER, ROWS, and selection window syntax |
| [Date/Time Functions](datetime/) | Date/time processing with TO_DATE, TO_CHAR, DATE_TRUNC, ADD_TIME, and others |
| [JSON Functions and Dot Notation](operators-json/) | JSON extraction, modification, and member access |
| [Regular Expression Functions](regex/) | Regex search and transformation with REGEXP_LIKE, REGEXP_SUBSTR, and others |
| [NEXTVAL](nextval/) | Automatic sequence values for Lookup table sequence columns |
| [User Context Functions](functions-full/#current-session-user) | CURRENT_USER, SESSION_USER, and internal user IDs |
| [Complete Function Reference](functions-full/) | Complete reference, including existing functions and CAST |

## Common Rules

- NULL input produces NULL output unless otherwise stated.
- Argument type mismatches produce `ERR-02036` or `ERR-02037`.

## Character and Binary Conversion

- [CAST](./functions-full/#cast): UTF-8 character boundaries, types, lengths, and compatibility
- [BLOB_TO_TEXT](./functions-full/#blob_to_text): decoding bytes of a stated charset into TEXT
- [TEXT_TO_BLOB](./functions-full/#text_to_blob): encoding UTF-8 characters into a BLOB of a stated charset
- [TO_HEX](./functions-full/#to_hex): an explicit HEX representation of a small value

## Aggregate and Selection Window Syntax

- [The full BNF of aggregate OVER and ROWS](../syntax/window-function-over-syntax/#rows-bnf)
- [The types, NULLs, and ties of the selecting aggregates](./aggregation/#arg_min)
- [The compensated sums KSUM](./aggregation/#ksum) and [NSUM](./aggregation/#nsum)
- [The SUBSAMPLE clause and the BOOL window form](../syntax/subsample-syntax/)
