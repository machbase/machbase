---
type: dbms
title: LOAD DATA INFILE
weight: 130
toc: true
description: Load a CSV file on the database server into existing text columns or create a table from the first line.
aliases:
  - /dbms/reference/sql/syntax/load-data-infile-syntax/
  - /dbms-9.0/reference/sql/syntax/load-data-infile-syntax/
---

{{< dbms_since "v8.5.0" >}}

| File and task | Method |
|---|---|
| Load a server-side text file one line at a time | `LOAD DATA INFILE` on this page |
| The file is on the host running the loader | [machloader](/dbms/reference/command-line-tools/machloader/) |
| Check the format and target before loading | [VALIDATE COPY](/dbms/sql/syntax/validate/) on 9.0 Standard |
| Match columns by header and load a table | [COPY FROM FILE](/dbms/sql/syntax/copy-syntax/#copy-from) on 9.0 Standard |

## Syntax {#syntax}

{{< sql_syntax name="load" >}}

```text
LOAD DATA INFILE 'file_path' INTO TABLE table_name
    [TABLESPACE tablespace_name]
    [AUTO { BULKLOAD | HEADUSE | HEADUSE_ESCAPE }]
    [{ FIELDS | COLUMNS } [TERMINATED BY 'char'] [ENCLOSED BY 'char']]
    [LINES TERMINATED BY 'char']
    [TRIM { ON | OFF }]
    [IGNORE number LINES]
    [MAX_LINE_LENGTH number]
    [ENCODED BY coding_name]
    [ON ERROR { STOP | IGNORE }]
```

## Options {#options}

| Option | Description |
|------|------|
| `AUTO BULKLOAD` | Insert each entire line into one column |
| `AUTO HEADUSE` | Create a table from first-row column names, then load data |
| `AUTO HEADUSE_ESCAPE` | Like `HEADUSE`, but replace reserved words/special characters with `_` |
| `TERMINATED BY 'char'` | Field separator (default `,`) |
| `ENCLOSED BY 'char'` | Field quote character (default `"`) |
| `LINES TERMINATED BY 'char'` | Record separator |
| `TRIM { ON \| OFF }` | Remove leading and trailing whitespace from columns (default ON) |
| `IGNORE number LINES` | Skip the first N lines, for example a header |
| `MAX_LINE_LENGTH number` | Maximum line length (default 512 KB) |
| `ENCODED BY coding_name` | File encoding (default UTF8) |
| `ON ERROR STOP\|IGNORE` | Stop or ignore on errors (default STOP) |

Supported encodings are `UTF8`, `MS949`, `KSC5601`, `EUCJP`, `SHIFTJIS`, `BIG5`, and `GB231280`.

## Examples {#examples}

Each statement is an independent example using a different file. Choose only statements for which the target is ready. To skip a header, specify `IGNORE 1 LINES`. To skip input errors, add `ON ERROR IGNORE` at the end.

```sql
-- Load a default CSV file (separator: ,  quote: ")
LOAD DATA INFILE '/tmp/sensor_data.csv' INTO TABLE sensor_log;

-- Skip one header line and load a semicolon-delimited file
LOAD DATA INFILE '/tmp/data.csv' INTO TABLE sample_data
    FIELDS TERMINATED BY ';' ENCLOSED BY '\''
    IGNORE 1 LINES
    ON ERROR IGNORE;

-- AUTO BULKLOAD: one column per line; create the table automatically
LOAD DATA INFILE '/tmp/raw.txt' INTO TABLE raw_table AUTO BULKLOAD;

-- AUTO HEADUSE: create columns from the first line, then load
LOAD DATA INFILE '/tmp/data_with_header.csv' INTO TABLE auto_table AUTO HEADUSE;

-- Specify encoding
LOAD DATA INFILE '/tmp/korean_data.csv' INTO TABLE Korean_table ENCODED BY MS949;
```

## Considerations {#considerations}

- Without `AUTO`, every target column must be `VARCHAR` or `TEXT`.
- The Machbase server process must be able to access the file path.
- If an error occurs during loading, rows already inserted remain in the table.
- For large files, decide whether you need parallel loading and a separate file for rejected rows. Compare [how machloader handles rejected rows](/dbms/troubleshooting/item/#failure-csv-import).
- `ON ERROR IGNORE` in this statement has different diagnostic behavior from the [views for VALIDATE and INSERT SELECT](/dbms/sql/syntax/validate/#apply).

## Comparison with machloader {#comparison-with-machloader}

| Item | LOAD DATA INFILE | machloader |
|------|-----------------|------------|
| Parallel processing | Unsupported | Supported |
| How to run it | SQL statement | CLI utility |
| Use | Small loads and scripts | Large bulk loads |

## Related documentation {#related-documentation}

- [SAVE DATA INTO Syntax](/dbms/sql/syntax/save-data-into-syntax/) — Save SELECT results to files

## DFQ / DFE {#dfq--dfe}

{{< dbms_since "v9.0.0" >}}

To load a subset of the rows, use `INSERT … SELECT … FROM READ(...)` on a supported table. Use `COPY (SELECT ...) TO FILE` to export to a file.

[DFQ](/dbms/files/read/analysis-load/) · [Convert files with DFQ and DFE](/dbms/files/export/conversion/)

## Input with offsets {#input-with-offsets}

{{< dbms_since "v9.0.0" >}}

Check for Z or an explicit offset first. DATETIME without an offset follows the input session zone.
Auto-detection interprets .1 as 100 ms.

[ISO 8601](/dbms/sql/functions/datetime/#iso90)
