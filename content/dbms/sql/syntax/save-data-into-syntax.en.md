---
type: dbms
title: SAVE DATA INTO
weight: 100
toc: true
description: Set the header, delimiter, quote character, and encoding in an existing CSV export script. The database server creates the output file.
aliases:
  - /dbms/reference/sql/syntax/save-data-into-syntax/
  - /dbms-9.0/reference/sql/syntax/save-data-into-syntax/
---

{{< dbms_since "v8.5.0" >}}

Before exporting, decide **which columns to send and in what order**. Use `HEADER ON` if the report needs column names. If the data includes commas, agree on field quoting with the consuming tool. For other formats or S3, use [COPY TO FILE in 9.0](/dbms/sql/syntax/copy-syntax/#copy-to).

## Syntax {#syntax}

```text
SAVE DATA INTO 'file_path'
    [HEADER { ON | OFF }]
    [{ FIELDS | COLUMNS }
        [TERMINATED BY 'char']
        [ENCLOSED BY 'char']
    ]
    [ENCODED BY coding_name]
    AS select_query
```

## Options {#options}

| Option | Default | Description |
|------|--------|------|
| `HEADER { ON \| OFF }` | OFF | Whether to write column names in the first row |
| `TERMINATED BY 'char'` | `,` | Field delimiter |
| `ENCLOSED BY 'char'` | `"` | Field quoting character |
| `ENCODED BY coding_name` | UTF8 | Output encoding |

Supported encodings are `UTF8`, `MS949`, `KSC5601`, `EUCJP`, `SHIFTJIS`, `BIG5`, and `GB231280`.

## Examples {#examples}

Run the examples independently. Substitute your filenames, tables, and time columns, and check for existing output files.

```sql
-- Basic CSV output
SAVE DATA INTO '/tmp/result.csv' AS SELECT * FROM sensor_log;

-- Include a header and use a semicolon delimiter
SAVE DATA INTO '/tmp/output.csv'
    HEADER ON
    FIELDS TERMINATED BY ';'
    AS SELECT name, time, value FROM sensor_log WHERE time > TO_DATE('2024-01-01', 'YYYY-MM-DD');

-- Specify delimiter and quoting characters
SAVE DATA INTO '/tmp/export.csv'
    HEADER ON
    FIELDS TERMINATED BY ';' ENCLOSED BY '\''
    ENCODED BY MS949
    AS SELECT * FROM t1 WHERE i1 > 100;

-- Export TAG table data
SAVE DATA INTO '/tmp/tag_export.csv'
    HEADER ON
    AS SELECT name, time, value
         FROM sensor_tag
        WHERE name = 'TEMP-01'
          AND time BETWEEN TO_DATE('2024-01-01', 'YYYY-MM-DD')
                       AND TO_DATE('2024-01-02', 'YYYY-MM-DD')
        ORDER BY time;
```

## Notes {#notes}

- The Machbase server process must be able to write to the path.
- If the output file already exists, an error is returned and the existing file remains unchanged.
  Use another filename or move the existing file before retrying.
- Empty SELECT results may produce an empty file or a header-only file.
- Lack of permission to access the path returns an error.

## Related documentation {#related-documentation}

- [LOAD DATA INFILE Syntax](/dbms/sql/syntax/load-data-infile-syntax/) — Load data from files into tables

## Choose SQL for each data transfer task {#choose-sql-for-each-data-transfer-task}

{{< dbms_since "v9.0.0" >}}

| Task | SQL |
| --- | --- |
| Query a file | [READ](/dbms/sql/syntax/read-syntax/) |
| Load selected rows | `INSERT … SELECT … FROM READ(...)` |
| Server-side CSV input and output | Export with `SAVE DATA INTO` and import with [LOAD DATA INFILE](/dbms/sql/syntax/load-data-infile-syntax/) |
| Load a table directly | [COPY FROM FILE](/dbms/sql/syntax/copy-syntax/#copy-from) |
| Export to 8 formats | [COPY TO FILE](/dbms/sql/syntax/copy-syntax/) |
| Convert files | `COPY (SELECT … FROM READ(...)) TO FILE …` |
| Database backup | [BACKUP](/dbms/sql/syntax/backup-restore-mount-syntax/) |

`COPY TO FILE` saves the result of one SELECT. To create an image for recovering a server database, follow the [backup and restore guide](/dbms/operations/admin/backup-restore-mount/).

[DFE](/dbms/files/export/)
