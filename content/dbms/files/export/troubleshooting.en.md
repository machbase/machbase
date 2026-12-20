---
type: dbms
title: Resolve export errors and verify output
weight: 120
toc: true
description: Decide how to retry when a file exists, an upload response is lost, or an array is too long.
nextstep: files/export/operations
aliases:
  - /dbms/dfe/troubleshooting/
  - /dbms-9.0/dfe/troubleshooting/
---

{{< dbms_since "v9.0.0" >}}

If an export fails, repeating the SQL immediately may conflict with a file that was already created
or replace an existing object. First check **which steps completed**.

1. If the source SELECT fails, check [READ and source permissions](/dbms/files/read/troubleshooting/) first.
2. If the write fails, check the destination, `FORMAT`, and `MODE`.
3. If the remote response was lost, [check whether the file was saved](#remote-completion) first.
4. If the file opens but the result differs, compare your read options with the [NULL and type preservation rules](/dbms/files/export/types/).

## Actions by diagnostic {#export-diagnostics}

Available in Standard Edition on Linux, macOS and Windows. The build must include Arrow for
Parquet, HDF5 for HDF5 output and libcurl for remote destinations.

[COPY syntax and write modes](/dbms/files/export/syntax/) · [Output format guides](/dbms/files/export/formats/)
· [Privileges and operations](/dbms/files/export/operations/)

| Diagnostic | Action |
| --- | --- |
| INVALID_OPTION | Check clause order, mode, type, precision, aliases and S3 options. |
| ACCESS_DENIED | Check source and destination grants, endpoint, credential source and filesystem access. |
| DESTINATION_EXISTS | Choose a new name if the local file already exists or the final conditional create conflicts. |
| STAGE · MODE REPLACE | Stage output cannot overwrite a file. [Choose a new name and check WRITE](/dbms/files/stage/operations/#errors). |
| LIMIT_EXCEEDED | Narrow the query or check the temporary space limit and S3 part count. |
| IO_ERROR | Check disk, encoding, TLS and upload response. Generic HTTP 409, REPLACE 409/412 and intermediate S3 failures are upload errors. |
| COMPLETION_UNKNOWN | Check object existence, contents and version before retrying. The write may have succeeded. |

## When the upload outcome is uncertain {#remote-completion}

`COMPLETION_UNKNOWN` also covers cases where the receiver has already saved the file.

| Finding | Next action |
|---|---|
| The key or file exists with the expected rows and values. | Record the batch as complete and do not repeat the request. |
| A previous batch uses that name, or the contents differ. | Compare the batch ID, time range, storage version, and source before deciding whether to replace it. |
| The final object is confirmed absent. | Fix the cause of the upload failure and retry with a new destination or conditional creation. |

A listing that fails for lack of permission does not prove the file is missing. [Read the S3 object again](/dbms/files/export/s3/#write-and-verify)
· [HTTPS upload responses](/dbms/files/export/https/)

## Reproduce common errors {#reproduce-common-errors}

[09-errors.sql](/assets/dbms-9.0/dfe/sql/09-errors.sql)

Complete [your first export](/dbms/files/export/getting-started/) and [the eight-file exercise](/dbms/files/export/formats/)
before testing each statement separately. Expect an existing-file conflict, a local write mode
syntax error, and conflicting NPZ options, in that order.

```sql
COPY (SELECT 2 AS id) TO FILE '/srv/export/hello.csv' FORMAT CSV;
COPY (SELECT 2 AS id) TO FILE '/srv/export/invalid.csv' FORMAT CSV MODE REPLACE;
SELECT * FROM READ('/srv/export/out.npz', 'format=npz',
                   'arrays_as_columns=true', 'array=id');
```

Duplicate column names cause INVALID_OPTION. Give the second column a distinct alias.

```sql
COPY (SELECT 1 AS id, 2 AS id) TO FILE '/srv/export/duplicate.json' FORMAT JSON;
```

## Array export and restore errors {#array-errors}

Create the files in the [array exercise](/dbms/files/export/#array-lab). Run [13-array-errors.sql](/assets/dbms-9.0/dfe/sql/13-array-errors.sql)
one statement at a time and drop the exercise table after the expected COPY failure.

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

The 3 elements in the first row exceed the limit in `DOUBLE[2]`. Change it to `DOUBLE[3]`. For
text files, also check field name casing and JSON array syntax.

- Check for non-finite floats before text export. Parse integers above 2⁵³ as integers to avoid rounding.
- Recreate the file from the source if HDF5 masks or NumPy lengths or offsets are corrupt. Keep auxiliary field names and values intact.
- For large arrays, check [memory and temporary disk space](/dbms/files/export/operations/) and retry with a smaller selection.
