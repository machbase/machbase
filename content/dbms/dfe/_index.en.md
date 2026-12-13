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
