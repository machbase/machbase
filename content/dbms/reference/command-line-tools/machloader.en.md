---
type: dbms
title: "machloader"
description: "Move data between a file on the client and a database table, then check which rows failed."
nextstep: troubleshooting/item
weight: 30
toc: true
aliases:
  - /dbms-9.0/reference/command-line-tools/machloader/
---

{{< dbms_since >}}

Import or export **files on the client** running `machloader`. In 9.0 Standard, if the database server can read the file directly, you can also use [VALIDATE COPY](/dbms/ingestion/validate-load/) to check it before changing the table.

| Task | Options to use | Verify results |
|---|---|---|
| Write to an existing table | `-i -t sensor_data -d data.csv` | Success and failure counts in the completion summary and keys actually stored |
| Skip one header row containing column names | Add `-H` to the preceding command. | Check that the first data row is present. |
| Export data | `-o -t sensor_data -d output.csv` | First row, column order and row count in the generated file |
| Obtain a format file | `-c -t sensor_data -f sensor_data.fmt` | Column names, types and time precision |
| Keep failed rows | Add `-l import.log -b import.bad` to the import command. | Compare the failure count in the log with the source rows. |

Choose the command that matches your task. **Running several examples on the same CSV file can insert duplicate rows.** Verify that the table and file exist in your environment, then substitute your own addresses, account and paths.

## Options {#options}

```bash
machloader -h
```

| Option | Description |
|------|------|
| `-s`, `--server=SERVER` | Server IP address (defaults to 127.0.0.1) |
| `-P`, `--port=PORT` | Server port (defaults to 5656) |
| `-u`, `--user=USER` | Username (defaults to SYS) |
| `-p`, `--password=PASSWORD` | User password (defaults to MANAGER) |
| `-i`, `--import` | Import mode |
| `-o`, `--export` | Export mode |
| `-c`, `--schema` | Schema file generation mode |
| `-t`, `--table=TABLE_NAME` | Target table name |
| `-f`, `--form=SCHEMA_FILE` | Schema filename |
| `-d`, `--data=DATA_FILE` | Data filename |
| `-m`, `--mode=MODE` | Import mode, either `append` (default) or `replace` |
| `-H`, `--header` | Treat the first row as a header on import and write column names as a header on export. |
| `-D`, `--delimiter=DELIMITER` | Field delimiter (defaults to `,`) |
| `-n`, `--newline=NEWLINE` | Record delimiter (defaults to `\n`) |
| `-e`, `--enclosure=ENCLOSURE` | Field enclosure character |
| `-r`, `--format=FORMAT` | File format (defaults to csv) |
| `-E`, `--encoding=CHARSET` | File encoding. Choose UTF8 (default), ASCII, MS949, KSC5601, EUCJP, SHIFTJIS, BIG5, GB231280 or UTF16. |
| `-F`, `--dateformat=DATEFORMAT` | Date format for datetime columns. Supports `unixtimestamp` and `nanotimestamp` |
| `-z`, `--timezone` | Time zone. Use a fixed offset such as `+0900` or `-1230`. In 9.0, you can also use names such as `UTC` and `Asia/Seoul`. |
| `-a`, `--atime` | Include `_ARRIVAL_TIME` (excluded by default) |
| `-C`, `--create` | Create the table on import if missing |
| `-l`, `--log=LOG_FILE` | Execution log file |
| `-b`, `--bad=BAD_FILE` | Bad file containing rejected source rows |
| `--first=FIRST_ROW` | Number of data rows to skip before import, applied separately from skipping the header with `-H` |
| `-I`, `--silent` | Reduce progress output. `-i` selects import mode. |
| `-S`, `--slash` | Use a backslash as the escape character. Set the field delimiter with `-D`. |
| `--summary` | Print selected options and exit without checking file data or constraints. |
| `-h`, `--help` | Display options |

## CSV import {#csv-import}

This example uses an existing `sensor_data` table and a file without a header. Match the column order, data types and time format first.

```bash
machloader -i -d data.csv -t sensor_data
```

For a server on another host, specify its address and port. `SYS` and `MANAGER` in the example refer to an initial practice environment.

```bash
machloader -i -s 192.168.0.10 -P 5656 -u SYS -p MANAGER \
    -d data.csv -t sensor_data
```

If the first record contains column names, add `-H`. This option skips the header and leaves the input column order unchanged.

```bash
machloader -i -d data.csv -t sensor_data -H
```

**Use replace mode with care.** `-m replace` clears existing rows before reading the file. If the file contains errors, the original data may already be gone and the table only partly loaded. To preserve existing data, check the file in a new practice table first and take a recoverable backup before replacing the data.

```bash
machloader -i -d data.csv -t sensor_data -m replace
```

This example skips the first 10 data records and starts reading at record 11 when numbering starts at 1. If the file has a header, also use `-H` to exclude it. Before resuming a failed import, check the keys and order of the rows that succeeded. A row number alone cannot replace a unique key.

```bash
machloader -i -d data.csv -t sensor_data --first=10
```

## CSV export {#csv-export}

Choose a separate output path to avoid overwriting the input file. The example writes a header in the first row.

```bash
machloader -o -d output.csv -t sensor_data -H
```

To export without a header, use `machloader -o -d output.csv -t sensor_data`.

For tables that support it, use `-a` to retain the server arrival time.

```bash
machloader -o -d output.csv -t sensor_data -a
```

### ARRAY columns {#array-columns}

{{< dbms_since "v8.7.0" >}}

Machbase DBMS 8.7.0 imports and exports ARRAY columns as `[value,null,value]`. Enclose the CSV field because the ARRAY contains commas.

```csv
1,"[1.5,null,3.5,4.5]"
```

A NULL array field differs from `"[null,null]"`, which has length 2 even though both elements are NULL. Tables with ARRAY columns use the INSERT path. `-I` only affects output. Because automatic table creation with `-C` does not infer ARRAY types, create the table explicitly beforehand if you need ARRAY columns. For type and NULL rules, see [Numeric ARRAY types](/dbms/sql/types/array/).

## Encoding and delimiters {#encoding-and-delimiters}

This example uses tab-separated text encoded in MS949.

```bash
machloader -i -d data.txt -t table_name -E MS949 -D '\t'
```

With a vertical bar (`|`) as the field delimiter, choose the import or export command according to the transfer direction.

```bash
machloader -i -d data.txt -t table_name -D '|'
machloader -o -d output.txt -t table_name -D '|'
```

## Set a time zone {#set-a-time-zone}

Select the example that matches the region where the file was created. Check the source offset before importing, and avoid running both examples on the same file.

```bash
machloader -i -d data.csv -t sensor_data -z +0900
machloader -i -d data.csv -t sensor_data -z -1230
```

## Specify DATETIME formats {#specify-datetime-formats}

Specify the column name and input format together. Here the file supplies the server arrival time.

```bash
machloader -i -d data.csv -t sensor_data -a \
    -F "_arrival_time YYYY-MM-DD HH24:MI:SS"
```

For Unix timestamps in seconds, use `unixtimestamp`.

```bash
machloader -i -d data.csv -t sensor_data \
    -F "time_column unixtimestamp"
```

For timestamps in nanoseconds, use `nanotimestamp`.

```bash
machloader -i -d data.csv -t sensor_data \
    -F "time_column nanotimestamp"
```

## Using schema files {#using-schema-files}

Generate a format file for import and export from an existing table on the server.

```bash
machloader -c -t sensor_data -f sensor_data.fmt
```

These examples use the same format file for import and export.

```bash
machloader -i -f sensor_data.fmt -d data.csv
machloader -o -f sensor_data.fmt -d output.csv
```

Here is a sample `sensor_data.fmt`. Start with a file generated from an existing table and edit it as needed.

```
table sensor_data
{
    name   varchar(64);
    time   datetime;
    value  double;
}
DATEFORMAT time "YYYY-MM-DD HH24:MI:SS"
```

Use `IGNORE` to skip unwanted columns in the input file.

```
table sensor_data
{
    id     integer;
    name   varchar(64);
    extra  varchar(32) IGNORE;
}
```

## Log and bad files {#log-and-bad-files}

```bash
machloader -i -d data.csv -t sensor_data \
    -l import.log -b import.bad
```

- `-l` records the execution log and success and failure counts.
- `-b` records failed rows in their original format.

If an import reports 3 failures out of 100 source rows, first check which rows the target table actually contains. Correct and retry only rejected rows. Restrict access to the log and bad files. Use [Load error checks](/dbms/troubleshooting/item/) to review the file path, header and encoding in that order.

## Automatic table creation {#automatic-table-creation}

`-C` creates a LOG table. When it reads file columns without a format file, it assigns names `c0`, `c1` and so on, and uses `VARCHAR(32767)` for every column. With `-C -H`, the first row supplies the column names. To retain types such as NUMERIC and ARRAY, define the target table in advance.

```bash
machloader -i -d data.csv -t new_table -C
machloader -i -d data.csv -t new_table_with_header -C -H   # Use the header for column names
```

## Examples {#examples}

`--summary` displays the selected options. It neither loads data nor checks source values for type errors or duplicates.

```bash
# Check settings before import (--summary)
machloader -i -d data.csv -t sensor_data --summary
```

Import only after checking the target and source. The final command shows how to export the loaded table to a separate file.

```bash
# Import a large file with log and bad files
machloader -i -d bigdata.csv -t sensor_data \
    -H -z +0900 \
    -l import_20240101.log -b import_20240101.bad

# Export the entire table
machloader -o -d export_20240101.csv -t sensor_data -H -a
```

## Input with offsets {#input-with-offsets}

{{< dbms_since "v9.0.0" >}}

Check for Z or an explicit offset first. DATETIME without an offset follows the input session zone. Auto-detection interprets .1 as 100 ms.

[ISO 8601](/dbms/sql/functions/datetime/#iso90)

## Preserve dates and times with a format file {#preserve-dates-and-times-with-a-format-file}

{{< dbms_since "v9.0.0" >}}

Format files generated with `-c` use boolean, date, time (p) and local_timestamp (p). Pass the same file with `-f` for export (-o) and import (-i). DATEFORMAT applies only to DATETIME. Use `-z Asia/Seoul` for input without offsets.

## Check integer overflow during loading {#integer-load}

`machloader` and `csvimport` skip rows with out-of-range integers and continue loading. Check the `-b` file for rejected rows and the `-l` log for the cause.
[Reserved values](/dbms/sql/types/#integer-storage) load as NULL. Check NULL counts as well as rejected rows.
