---
type: docs
title: '13.12 Troubleshooting and limits'
weight: 120
toc: true
aliases:
  - /dbms-9.0/dfe/troubleshooting/
---

{{< dbms_since "v9.0.0" >}}

Available in Standard Edition on Linux, macOS and Windows. The build must include Arrow for
Parquet, HDF5 for HDF5 output and libcurl for remote destinations.

[13.2 COPY syntax and write modes](../syntax/) · [13.4 Output formats](../formats/) · [13.11 Privileges and operations](../operations/)

| Diagnostic | Action |
| --- | --- |
| INVALID_OPTION | Check clause order, mode, type, precision, aliases and S3 options. |
| ACCESS_DENIED | Check source and destination grants, endpoint, credential source and filesystem access. |
| DESTINATION_EXISTS | Use a new name after a local or final conditional create conflict. |
| LIMIT_EXCEEDED | Reduce the result or check the spool limit and S3 part count. |
| IO_ERROR | Check disk, encoding, TLS and upload response. Generic HTTP 409, REPLACE 409/412 and intermediate S3 failures are upload errors. |
| COMPLETION_UNKNOWN | Check object existence, contents and version before retrying. The write may have succeeded. |

## Reproduce common errors

[09-errors.sql](/assets/dbms-9.0/dfe/sql/09-errors.sql)

After 01 and 03, run one statement at a time. Expect an existing file, an invalid local mode and
conflicting NPZ options, respectively.

```sql
COPY (SELECT 2 AS id) TO FILE '/srv/export/hello.csv' FORMAT CSV;
COPY (SELECT 2 AS id) TO FILE '/srv/export/invalid.csv' FORMAT CSV MODE REPLACE;
SELECT * FROM READ('/srv/export/out.npz', 'format=npz',
                   'arrays_as_columns=true', 'array=id');
```

Duplicate column names raise INVALID_OPTION. Assign a different alias to the second column.

```sql
COPY (SELECT 1 AS id, 2 AS id) TO FILE '/srv/export/duplicate.json' FORMAT JSON;
```
