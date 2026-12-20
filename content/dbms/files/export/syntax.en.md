---
type: dbms
title: COPY TO FILE syntax and write modes
weight: 20
toc: true
description: Specify the path, format, and mode in order. Compare overwrite behavior for local files and remote objects.
nextstep: files/export/formats
aliases:
  - /dbms/dfe/syntax/
  - /dbms-9.0/dfe/syntax/
---

{{< dbms_since "v9.0.0" >}}

`COPY (SELECT …) TO FILE` writes the SELECT result to one path the server can access. To load a
table, use [`COPY … FROM FILE`](/dbms/sql/syntax/copy-syntax/#copy-from).

{{< dbms-path "COPY TO FILE clause order" "COPY (SELECT …)" "TO FILE 'path'" "FORMAT" "Optional MODE" "WITH for S3" >}}

```bnf
<copy> ::= "COPY" "(" <select> ")" "TO" "FILE" <destination>
           "FORMAT" <format> <mode-opt> <with-opt>
<destination> ::= <sql-string>
<format> ::= "PARQUET" | "CSV" | "TSV" | "JSONL" | "JSON" | "NPY" | "NPZ" | "HDF5"
<mode-opt> ::= ε | "MODE" "CREATE" | "MODE" "REPLACE"
<with-opt> ::= ε | "WITH" "(" <s3-option> ")"
<s3-option> ::= "'" "target.s3.profile=" <profile-name> "'"
```

Place SELECT in parentheses and enclose one server path or URI in single quotes. FORMAT determines
the output format regardless of the extension. Specify FORMAT, MODE, and WITH in that order. In
the diagram, ε means you may omit the clause.

## Decide whether to keep an existing file {#create-or-replace}

For repeated exports to local files, append a batch or run number to create a new path. Consider `MODE REPLACE`
only when you intend to replace an existing version in object storage.

| Destination | CREATE (default) | REPLACE |
| --- | --- | --- |
| Path or file URI | Create a new file | Syntax error |
| S3 URI | Conditional creation | Create or replace |
| HTTPS PUT | `If-None-Match: *` | Unconditional PUT |
| [Stage](/dbms/files/stage/quick-start/#export) | New files only | Unsupported |

For `TO FILE '@SYS.REPORTS/avg.parquet'`, you need `WRITE` on a writable stage. An S3 stage uses its registered profile. You cannot override it with `WITH`. The following profile option applies to direct S3 URIs.

WITH accepts a single S3 option, such as `WITH ('target.s3.profile=archive-writer')`. Use aliases
to disambiguate duplicate names and CAST unsupported types. Column order follows the SELECT list.
For stable row ordering, include a tie-breaking key in ORDER BY.

## Check the output with one row {#single-row}

The following example creates `single.csv` with a single `id` column. The file contains a header
and one data row.

```sql
COPY (SELECT CAST(4659 AS LONG) AS id)
TO FILE '/srv/export/single.csv' FORMAT CSV;
```

[Local files and file URIs](/dbms/files/export/local/) · [Output format guides](/dbms/files/export/formats/)
· [Write objects to S3](/dbms/files/export/s3/) · [HTTPS PUT](/dbms/files/export/https/)

## Export and restore numeric arrays {#copy-array}

{{< dbms_since "v9.0.0" >}}

Use `SELECT id, a` to preserve each row’s array. Use `SELECT id, a[0], a[1], a[2]` to export
individual measurements as separate columns.

COPY accepts integer and floating-point arrays. DECIMAL arrays are unsupported.
[Export and restore numeric arrays](/dbms/files/export/types/#numeric-arrays) ·
[COPY / READ](/dbms/files/export/formats/#array-formats)
