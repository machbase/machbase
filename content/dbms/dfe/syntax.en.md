---
type: docs
title: '13.2 COPY syntax and write modes'
weight: 20
toc: true
aliases:
  - /dbms-9.0/dfe/syntax/
---

{{< dbms_since "v9.0.0" >}}

```bnf
<copy> ::= "COPY" "(" <select> ")" "TO" "FILE" <destination>
           "FORMAT" <format> <mode-opt> <with-opt>
<destination> ::= <sql-string>
<format> ::= "PARQUET" | "CSV" | "TSV" | "JSONL" | "JSON" | "NPY" | "NPZ" | "HDF5"
<mode-opt> ::= ε | "MODE" "CREATE" | "MODE" "REPLACE"
<with-opt> ::= ε | "WITH" "(" <s3-option> ")"
<s3-option> ::= "'" "target.s3.profile=" <profile-name> "'"
```

Enclose the SELECT in parentheses. Quote one server path or URI with single quotes. FORMAT
determines the encoding regardless of the extension. Keep FORMAT, MODE and WITH in this order. ε
means omission.

| Destination | CREATE (default) | REPLACE |
| --- | --- | --- |
| Path or file URI | New file | Syntax error |
| S3 | Conditional create | Create or replace |
| HTTPS PUT | `If-None-Match: *` | Unconditional PUT |

Only S3 accepts WITH, with one option such as `WITH ('target.s3.profile=archive-writer')`. Give
duplicate columns unique aliases. Use CAST for unsupported types. The SELECT list sets column
order. Use ORDER BY with a unique tie breaker for reproducible row order.

```sql
COPY (SELECT CAST(4659 AS LONG) AS id)
TO FILE '/srv/export/single.csv' FORMAT CSV;
```

[13.3 Local files and file URIs](../local/) · [13.4 Output formats](../formats/) · [13.6 Saving objects to S3](../s3/) · [13.7 HTTPS PUT](../https/)

## Export and restore numeric arrays {#copy-array}

{{< dbms_since "v9.0.0" >}}

Use `SELECT id, a` to preserve each row’s array. Use `SELECT id, a[0], a[1], a[2]` to export
individual measurements as separate columns.

COPY accepts integer and floating-point arrays. DECIMAL arrays are unsupported.
[Export and restore numeric arrays](../types/#numeric-arrays) ·
[COPY / READ](../formats/#array-formats)
