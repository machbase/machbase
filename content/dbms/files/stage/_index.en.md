---
type: dbms
title: "Share files with STAGE"
weight: 5
toc: true
description: "Share a location by name. Administrators set access, and users locate files by relative path."
nextstep: files/stage/quick-start
---

{{< dbms_since "v9.0.0" >}} Standard Edition

A machine produces a new CSV every day. How can analysts find each file without asking an
administrator for the server path?

A **stage** is a database object that names a directory or remote location accessible to the server.
The administrator controls who can read or create files there.

## Open a shared file {#shared}

If you have read access, find the owner and name in `SHOW STAGES`. Here SYS has shared PLC_DATA. To
set up a location from scratch, start with [your first stage](/dbms/files/stage/quick-start/).

```sql
SHOW STAGES;
LIST STAGE SYS.PLC_DATA PREFIX 'part-' LIMIT 10;
SELECT * FROM '@SYS.PLC_DATA/' ORDER BY ENTRY_TYPE, RELATIVE_PATH;
SELECT * FROM READ('@SYS.PLC_DATA/part-01.csv', 'header=true') LIMIT 5;
```

Append the `RELATIVE_PATH` from `LIST STAGE` or `SELECT` to `@SYS.PLC_DATA/`. For HTTP(S), FTP(S) and TFTP, get
the relative path from the administrator and query that file directly.

Use `LIST STAGE` to find files or `SELECT` to browse folders. Try the
[interactive file browser](/dbms/files/stage/listing/#explorer).

## Read a stage path {#path}

{{< dbms-stage-path "SYS" "PLC_DATA" "2026/12/part-01.csv" >}}

The `@` prefix tells Machbase to resolve a stage name. With a root of `/data/factory/plc` the server
opens `/data/factory/plc/2026/12/part-01.csv`. Preserve the case of the file name.

For ANALYST, `@PLC_DATA/…` refers to **ANALYST’s own** stage. To use the one owned by SYS, write
`@SYS.PLC_DATA/…`.

## What gets stored? {#lifecycle}

| Action | What persists |
|---|---|
| `CREATE STAGE` | Registers a location and its settings. It uploads no files and inserts no rows. |
| `READ()` | Returns rows. Tomorrow’s files in the same directory use the same stage. |
| `COPY … FROM FILE` | Stores rows in a table. Later file changes do not update the stored rows. |
| `COPY … TO FILE` | Creates a new file from query results. |
| `DROP STAGE` | Removes the definition and grants. Source files, output files and loaded rows remain. |

## Choose a task {#guides}

{{< dbms-cards >}}
files/stage/quick-start|Your first stage|Query three measurements and export two averages
files/stage/manage|Manage stages|Choose an owner, rename or drop a stage
files/stage/storage|Connect storage|Compare local paths, NAS, S3 and remote servers
files/stage/listing|Working with file listings|Compare LIST STAGE and SELECT, browse folders and match names
files/stage/privileges|Access control|Check effective rights and pause writes
files/stage/operations|Operations|Decide when to retry and check a restored stage
{{< /dbms-cards >}}

[STAGE syntax and diagrams](/dbms/sql/syntax/stage-syntax/)
