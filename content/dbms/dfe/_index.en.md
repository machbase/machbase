---
type: docs
title: '13. DFE(DIRECT FILE EXPORT)'
weight: 130
toc: true
aliases:
  - /dbms-9.0/dfe/
---

{{< dbms_since "v9.0.0" >}}

DFE (Direct File Export) writes the result of a SELECT to one file or object. Use COPY to export a
table, a view, an aggregate or rows read from another file.

```sql
COPY (SELECT CAST(4659 AS LONG) AS id)
TO FILE '/srv/export/hello.csv' FORMAT CSV;
```

Available in Standard Edition on Linux, macOS and Windows. The build must include Arrow for
Parquet, HDF5 for HDF5 output and libcurl for remote destinations.

For a first export, follow 13.1. For CSV to Parquet conversion, go to 13.8. To export data already
in a table, see 13.9.

## Contents

- [13.1 Getting started](./getting-started/)
- [13.2 COPY syntax and write modes](./syntax/)
- [13.3 Local files and file URIs](./local/)
- [13.4 Output formats](./formats/)
- [13.5 Data types and NULLs](./types/)
- [13.6 Saving objects to S3](./s3/)
- [13.7 HTTPS PUT](./https/)
- [13.8 Converting files with DFQ and DFE](./conversion/)
- [13.9 Exporting table data and aggregates](./table-export/)
- [13.10 Running COPY in applications](./clients/)
- [13.11 Privileges and operations](./operations/)
- [13.12 Troubleshooting and limits](./troubleshooting/)

[Sample CSV files](/assets/dbms-9.0/dfe/samples.zip) · [SQL and Python examples](/assets/dbms-9.0/dfe/sql-examples.zip)

[DFQ](/dbms/dfq/) · [COPY SQL](/dbms/reference/sql/syntax/copy-syntax/)

## Export and restore numeric arrays {#array-lab}

Extract the [SQL and Python examples](/assets/dbms-9.0/dfe/sql-examples.zip). Use an empty writable
`/srv/export` on the DB server and a lab database with unused table names `DOC_SENSOR` and
`DOC_DEC`.

1. Run [10-array-export.sql](/assets/dbms-9.0/dfe/sql/10-array-export.sql) to export [sensor arrays](./types/#sensor-example) to eight formats. The script drops the lab table at the end.
2. Run [11-array-read.sql](/assets/dbms-9.0/dfe/sql/11-array-read.sql) and check for lengths 3, 0, NULL and 2 in ID order for each file.
3. Run [12-array-conversion.sql](/assets/dbms-9.0/dfe/sql/12-array-conversion.sql) for [three conversions](./conversion/#convert-array). From the extracted directory, run the commands below and look for `OK` for all 11 files.

```bash
python3 -m pip install -r requirements.txt
python3 python/verify_arrays.py /srv/export
```

Run [13-array-errors.sql](./troubleshooting/#array-errors) one statement at a time. Use fresh output
paths on subsequent runs.
