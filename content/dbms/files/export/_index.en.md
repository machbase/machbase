---
type: dbms
title: Export files with COPY TO FILE
weight: 20
toc: true
description: Save a query result to a file, then open it in another application to check the row count and values.
nextstep: files/export/getting-started
aliases:
  - /dbms/dfe/
  - /dbms-9.0/dfe/
---

{{< dbms_since "v9.0.0" >}}

**Direct File Export (DFE)** uses `COPY … TO FILE` to save one query result as a single file or
object. Use `SELECT` to export just the rows and columns a recipient needs, or summarize
thousands of readings as a few averages by sensor.

The file captures the result at export time. To include later rows, query the desired period
again and create a new report.

{{< dbms-path "Export steps" "Select rows" "Check names and types" "COPY TO FILE" "Verify saved rows" >}}

To write into a shared folder, [export to a stage and read the result back](/dbms/stage/quick-start/#export). Writing requires `WRITE`. Reading the result requires `READ`.

## Choose an export task {#choose-an-export-task}

{{< dbms-cards >}}
files/export/getting-started|Save one CSV row|Check the path and permissions, then read the file back
files/export/table-export|Report by device|Combine the readings and means for devices A and B in one file
files/export/conversion|Convert a file|Convert CSV to Parquet and JSON without loading a table
files/export/formats|Choose an output format|Match strings, NULLs, dates, and arrays to your analysis tool
{{< /dbms-cards >}}

## Data flow in a single statement {#data-flow-in-a-single-statement}

In the example below, the expression **in parentheses** after `COPY` specifies the data to save.
The path after `TO FILE` is where the database server writes the file. `FORMAT` determines the
file format. Choose a new name if the file exists. This example shares a path with [the first exercise](/dbms/files/export/getting-started/),
so run it just once.

```sql
COPY (SELECT CAST(4659 AS LONG) AS id)
TO FILE '/srv/export/hello.csv' FORMAT CSV;
```

| Source | Result | SQL |
|---|---|---|
| Table or view | One file | `COPY (SELECT …) TO FILE …` |
| File | Result rows | [`SELECT … FROM READ(…)`](/dbms/files/read/) |
| File | Another file | [`COPY (SELECT … FROM READ(…)) TO FILE …`](/dbms/files/export/conversion/) |
| File | Table | [`COPY … FROM FILE …`](/dbms/sql/syntax/copy-syntax/#copy-from) |

This feature is available in Standard Edition on Linux, macOS, and Windows. The build must include
Arrow for Parquet, the HDF5 library for HDF5, and libcurl for remote storage. Local exports create
a new file by default and refuse to overwrite an existing one.

## Contents {#contents}

- [Getting started](/dbms/files/export/getting-started/)
- [COPY syntax and write modes](/dbms/files/export/syntax/)
- [Local files and file URIs](/dbms/files/export/local/)
- [Output format guides](/dbms/files/export/formats/)
- [Data types and NULL handling](/dbms/files/export/types/)
- [Write objects to S3](/dbms/files/export/s3/)
- [HTTPS PUT](/dbms/files/export/https/)
- [Convert files with DFQ and DFE](/dbms/files/export/conversion/)
- [Export table data and analysis results](/dbms/files/export/table-export/)
- [Run COPY from an application](/dbms/files/export/clients/)
- [Privileges and operations](/dbms/files/export/operations/)
- [Troubleshooting and supported features](/dbms/files/export/troubleshooting/)

[Sample CSV files](/assets/dbms-9.0/dfe/samples.zip) · [SQL and Python examples](/assets/dbms-9.0/dfe/sql-examples.zip)

[DFQ](/dbms/files/read/) · [COPY SQL](/dbms/sql/syntax/copy-syntax/)

## Export and restore numeric arrays {#array-lab}

Extract the [SQL and Python examples](/assets/dbms-9.0/dfe/sql-examples.zip). On the DB server,
prepare an empty, writable `/srv/export` directory. Make sure the exercise database has no objects
named `DOC_SENSOR` or `DOC_DEC`. The procedure below **checks all formats together**. It shares
file names with the individual format examples, so choose one approach.

| What to verify | Steps to run |
|---|---|
| Export in one format | Run only [table creation and input](/dbms/files/export/types/#sensor-example) → [format-specific `COPY` and `READ`](/dbms/files/export/formats/#array-formats) → drop the table you created |
| Compare eight formats and conversions | Run SQL scripts 10–12 below. Script 10 creates and drops the sample table, so script 11 onward uses **only the files**. |

The four inputs are `[1,NULL,3]`, `[]`, a NULL array, and `[1,2]`. Their lengths are 3, 0, NULL,
and 2, respectively.

1. Run [10-array-export.sql](/assets/dbms-9.0/dfe/sql/10-array-export.sql) to export the [sensor arrays](/dbms/files/export/types/#sensor-example) in 8 formats. The script drops the exercise table at the end.
2. Run [11-array-read.sql](/assets/dbms-9.0/dfe/sql/11-array-read.sql) and verify array lengths of 3, 0, NULL and 2 in ID order for each file.
3. Run [12-array-conversion.sql](/assets/dbms-9.0/dfe/sql/12-array-conversion.sql) to [convert three files](/dbms/files/export/conversion/#convert-array). Run the following command from the directory where you extracted the examples. Each of the 11 files should show `OK`.

```bash
python3 -m pip install -r requirements.txt
python3 python/verify_arrays.py /srv/export
```

Run the expected failures in [13-array-errors.sql](/assets/dbms-9.0/dfe/sql/13-array-errors.sql)
one statement at a time in [the order shown here](/dbms/files/export/troubleshooting/#array-errors).
Use a new output path for each rerun.
