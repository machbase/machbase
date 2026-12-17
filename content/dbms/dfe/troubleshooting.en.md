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

## Array export and restore errors {#array-errors}

After creating the files in the [array lab](../#array-lab), run
[13-array-errors.sql](/assets/dbms-9.0/dfe/sql/13-array-errors.sql) one statement at a time. Drop
the lab table after COPY fails.

```sql
CREATE LOG TABLE DOC_DEC (v DECIMAL(12,4)[3]);
COPY (SELECT v FROM DOC_DEC) TO FILE '/srv/export/reject.h5' FORMAT HDF5;
DROP TABLE DOC_DEC;
```

Here `ERR-02849 COPY INVALID_OPTION` indicates an unsupported DECIMAL array. Export each element as
a scalar DECIMAL column to preserve decimal precision.

```sql
SELECT id, a FROM READ('/srv/export/sensor.csv', 'format=csv',
    'header=true', 'null_values=NULL',
    'project.id=id', 'project.a=a',
    'type.a=DOUBLE[2]');
```

```text
ERR-02848: READ LIMIT_EXCEEDED: ARRAY length exceeds 2
```

The first row has three elements, exceeding `DOUBLE[2]`. Use `DOUBLE[3]`. For text files, also check
field name case and JSON array syntax.

- Check for non-finite floats before text export. Parse integers above 2⁵³ as integers to avoid rounding.
- Regenerate files with damaged HDF5 masks or NumPy lengths or offsets. Keep auxiliary fields and their names intact.
- For large arrays, check [memory and temporary disk space](../operations/) and retry with a smaller selection.
