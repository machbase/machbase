---
type: docs
title: '12.2 Checking File Structure and Columns'
weight: 20
toc: true
aliases:
  - /dbms-8.9/dfq/inspect/
---

{{< dbms_since "v8.9.0" >}}

When you first receive a file, check its internal targets and the columns it actually returns.

## DESC and Help

```sql
DESC '/srv/dfq/sensor.csv';
DESC '/srv/dfq/arrays.npz';
DESC '/srv/dfq/sensor.h5';
DESC '/srv/dfq/lerobot/v30';
HELP READ;
HELP READ CSV;
HELP READ SQL;
```

HELP is machsql's static help. It does not open and inspect the file, and it does not stand in for
what the server actually supports. DESC reads the real structure using the server's file access and
its readers.
A file description shows information such as FILE, SOURCE MAP, STRUCTURE, COLUMNS, HELP, and
NOTES.

```text
file/dataset
 ├─ NPZ: main.npy → array=main
 ├─ HDF5: /records → dataset=/records
 │         /table → group=/table
 └─ LeRobot: data → target=steps
              meta → target=episodes / tasks
              media reference → target=media
```

LeRobot's `[reference; not opened]` does not mean the media file was actually read and verified.
DESC shows the dataset's declarations and how they connect to the metadata and data already
opened.

## Exploration by Purpose

| Purpose | Call options | What to look at |
|---|---|---|
| The list of query targets | mode=list | The exact target IDs, their capabilities, and the reasons |
| The logical structure | mode=schema | Source types, fields, shapes, and their SQL representations |
| The SQL result columns | mode=inspect, view=columns | COLUMN_NAME, SQL_TYPE, size, NULLABLE |
| The declared field paths | mode=inspect, view=fields | The original paths, whether they are supported, and the re-query SQL |
| The applicable options | mode=inspect, view=options | Defaults and allowed values |
| The effective settings | mode=inspect, view=option_values | The settings applied to the current call |
| Read diagnostics | mode=inspect, view=diagnostics | The reasons for unsupported features and partial exploration |
| The returnable targets | mode=inspect, view=targets | Target names and kinds, and whether each is the default |
| Support per operation | mode=inspect, view=capabilities | A STATUS per operation and the reason when unsupported |
| The file description | mode=inspect, view=describe | Returns the same content as DESC, structured |
| A description for display | mode=inspect, view=describe_text | One column of description text, including the SOURCE MAP |
| The format's internal structure | mode=inspect, view=structure | The whole internal structure that reader provides |
| Skipped rows | mode=inspect, view=rejects | The rows excluded by `on_error=skip` and why |
| Reference re-query operations | mode=inspect, view=ref_operations | What you can do with `_REFS`, with example SQL |

There are format-specific views too. NPZ lists its arrays with `view=arrays`, and HDF5 lists its
datasets and groups with `view=datasets`.

Which views and operations are available differs per format. Check the applicable options with
`view=options` and the support per operation with `view=capabilities`.

```sql
SELECT * FROM READ('/srv/dfq/sensor.csv','mode=list');
SELECT COLUMN_NAME,SQL_TYPE FROM READ('/srv/dfq/sensor.csv',
 'mode=inspect','view=columns') ORDER BY COLUMN_ORDINAL;
SELECT * FROM READ('/srv/dfq/arrays.npz','mode=inspect','view=arrays');
SELECT DATASET,KIND,DTYPE,SHAPE FROM READ('/srv/dfq/sensor.h5',
 'mode=inspect','view=datasets');
```

A NULL `ROW_COUNT` from `mode=list` means the row count could not be determined quickly. It does not
mean there are no rows.

- Read READABLE together with the per-operation capabilities. Do not read `unknown` as support.
- In later queries, use the target and path the listing returned exactly as given. Do not change the
  name, case, or slashes yourself.

## Checking Columns with the Selection Options Kept

```sql
SELECT COLUMN_NAME,SQL_TYPE FROM READ('/srv/dfq/sensor.h5',
 'dataset=/records','mode=inspect','view=columns') ORDER BY COLUMN_ORDINAL;
```

The columns of the default target and of a target you select explicitly can differ. So the result
columns match only when the projection, names, types, and target are specified **exactly as in the
real query**.

Columns produced by an aggregate or expression in the outer SELECT cannot be checked this way. Use a
client API such as JDBC metadata or `SQLDescribeCol`.

`view=structure` works only where the reader provides it. Do not use it as a general structure query
that works on every format. How HDF5 distinguishes its internal structure from the file description
is covered in [HDF5](../formats/hdf5/).
