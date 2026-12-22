---
type: dbms
title: Inspect file structure and output columns
weight: 20
toc: true
description: Use DESC to inspect a file and identify the SQL columns and operations available for a selected dataset.
nextstep: files/read/read-options
aliases:
  - /dbms/dfq/inspect/
  - /dbms-9.0/dfq/inspect/
---

{{< dbms_since "v9.0.0" >}}

Suppose one device records time series from several sensors in a single HDF5 file. First choose
a **target** inside the file, then check the **column names and types** available to SQL. Prepare
the [basic samples](/assets/dbms/en/9.0/dfq/samples.zip) under `/srv/dfq` on the database server.

{{< dbms-path "Inspect a READ source" "Inspect with DESC" "Choose target and path" "view=columns" "Check values with SELECT" >}}

| What you need | How to inspect | Next step |
|---|---|---|
| Which part of the file should I read? | `DESC` or `mode=list` | Copy the exact name, including case |
| Which columns will the query return? | `mode=inspect`, `view=columns` | Compare original input types with SQL result types |
| Why is a row missing? | `mode=inspect`, `view=rejects` | Check the starting line of the [rejected record](/dbms/files/read/troubleshooting/#csv-rejected-row) |

## DESC and help {#desc-and-help}

`DESC STAGE SYS.PLC_DATA` describes the registration and privileges. `DESC '@SYS.PLC_DATA/'`
describes the [five listing columns](/dbms/files/stage/listing/#describe).
`DESC '@SYS.PLC_DATA/part-01.csv'` describes the CSV columns. Use `mode=list` to discover targets
inside a file.

When running SQL returned by DESCRIBE on a shared view, keep the owner in `@SYS.PLC_DATA/…`. See how the owner affects [stage path resolution](/dbms/files/stage/#path).

```sql
DESC '/srv/dfq/sensor.csv';
DESC '/srv/dfq/arrays.npz';
DESC '/srv/dfq/sensor.h5';
DESC '/srv/dfq/lerobot/v30';
HELP READ;
HELP READ CSV;
HELP READ SQL;
```

HELP displays static machsql help. It neither inspects your file nor verifies what the server supports.
DESC reads the file’s actual structure using server permissions and readers. The description includes
FILE, SOURCE MAP, STRUCTURE, COLUMNS, HELP and NOTES.

```text
File or dataset
 ├─ NPZ: main.npy → array=main
 ├─ HDF5: /records → dataset=/records
 │         /table → group=/table
 └─ LeRobot: data → target=steps
              meta → target=episodes / tasks
              media references → target=media
```

For LeRobot, `[reference; not opened]` indicates the media file has not been opened and verified.
DESC shows the dataset’s declarations and their links to metadata and data files that have already
been opened.

| Source | What to look for in the structure | Exercise after selection |
|---|---|---|
| `arrays.npz` | `main.npy` | [Select one array with `array=main`](/dbms/files/read/formats/npz/#example-1) |
| `sensor.h5` | `/records` or `/table` | [Select a dataset and group](/dbms/files/read/formats/hdf5/) |
| `lerobot/v30` | `steps`, `episodes`, `tasks`, `media` | [Inspect steps and media references](/dbms/files/read/formats/lerobot/) |

## Inspect by task {#inspect-by-task}

| Purpose | Call options | What to check |
|---|---|---|
| The list of query targets | mode=list | Exact target IDs, capabilities and reasons |
| The logical structure | mode=schema | Source types, fields, shapes, and their SQL representations |
| The SQL result columns | mode=inspect, view=columns | COLUMN_NAME, SQL_TYPE, size, NULLABLE |
| The declared field paths | mode=inspect, view=fields | Original paths, support status and SQL for retrieval |
| The applicable options | mode=inspect, view=options | Defaults and allowed values |
| The effective settings | mode=inspect, view=option_values | The settings applied to the current call |
| Read diagnostics | mode=inspect, view=diagnostics | Reasons for unsupported operations or partial inspection |
| Available targets | mode=inspect, view=targets | Target names, types and default status |
| Support per operation | mode=inspect, view=capabilities | STATUS per operation and the reason for lack of support |
| The file description | mode=inspect, view=describe | Return the contents of DESC as structured data |
| Human-readable description | mode=inspect, view=describe_text | One text column describing the source, including SOURCE MAP |
| The format's internal structure | mode=inspect, view=structure | Full internal structure provided by this reader |
| Skipped rows | mode=inspect, view=rejects | The rows excluded by `on_error=skip` and why |
| Retrieval operations for references | mode=inspect, view=ref_operations | What you can do with `_REFS`, with example SQL |

Some views are format-specific. For NPZ, list arrays with `view=arrays`. For HDF5, list datasets
and groups with `view=datasets`.

Available views and operations vary by format. Check options with `view=options` and supported
operations with `view=capabilities`.

```sql
SELECT * FROM READ('/srv/dfq/sensor.csv','mode=list');
SELECT COLUMN_NAME,SQL_TYPE FROM READ('/srv/dfq/sensor.csv',
 'mode=inspect','view=columns') ORDER BY COLUMN_ORDINAL;
SELECT * FROM READ('/srv/dfq/arrays.npz','mode=inspect','view=arrays');
SELECT DATASET,KIND,DTYPE,SHAPE FROM READ('/srv/dfq/sensor.h5',
 'mode=inspect','view=datasets');
```

A NULL `ROW_COUNT` in `mode=list` means the row count has yet to be determined. An empty result
has a count of 0.

- Check READABLE and the capability of each operation together. A value of `unknown` does not confirm support.
- In later queries, use the target and path the listing returned exactly as given. Do not change the
  name, case, or slashes yourself.

## Check columns with the same selection options {#check-columns-with-the-same-selection-options}

```sql
SELECT COLUMN_NAME,SQL_TYPE FROM READ('/srv/dfq/sensor.h5',
 'dataset=/records','mode=inspect','view=columns') ORDER BY COLUMN_ORDINAL;
```

This result uses the `/records` dataset. Selecting `group=/table` reads each dataset directly under
that group as a column, so the result columns can differ. Inspect with the same `target`, path, `project.*`
and `type.*` as the actual query.

Columns produced by an aggregate or expression in the outer SELECT cannot be checked this way. Use a
client API such as JDBC metadata or `SQLDescribeCol`.

`view=structure` requires explicit reader support and is unavailable for some formats. See [HDF5](/dbms/files/read/formats/hdf5/)
for the difference between internal structure and file description.
