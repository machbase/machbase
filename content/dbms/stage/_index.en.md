---
type: dbms
title: File sharing and management · STAGE
weight: 80
toc: true
description: Share storage and browse, copy, move or delete files and directories.
nextstep: stage/first
aliases:
  - /dbms/files/stage/
---

{{< dbms_since "v9.0.0" >}} Standard Edition

A **stage** is a database object that names a file location and controls access to it. With a
shared stage name and a relative path, you can open a file without knowing its server directory
or S3 address.

Suppose an administrator registers `/data/reports` as `SYS.REPORTS`. An analyst opens
`@SYS.REPORTS/2026/result.csv`. The server checks the analyst’s access and locates the file
under the registered directory.

{{< dbms-path "Resolve an External stage path" "@SYS.REPORTS" "Check READ" "/data/reports" "2026/result.csv" >}}

Uploading a CSV leaves it as a single file. Use `READ()` to query its measurements directly, or
`COPY … FROM FILE` to store them as rows in a table.

## Where should private and shared files go? {#locations}

[Save your first CSV in personal storage](/dbms/stage/first/). Copy it to a named stage to share it. Ask SYS to register existing storage such as a server folder or S3.

| Stage | Path | Creation and default mode | Sharing |
|---|---|---|---|
| [USER](/dbms/stage/personal/) | `@~/a.csv` | Automatic per account | Private |
| [Internal](/dbms/stage/internal/) | `@REPORTS/a.csv` | Any user · READ WRITE | Yes |
| [External](/dbms/stage/manage/) | `@SYS.IMPORTS/a.csv` | SYS specifies LOCATION · READ ONLY | Yes |

**Names and grants are instance-wide.** Changing databases with `USE` preserves file access. Stage mode and grants govern file changes even in a read-only logical database. Loading tables requires a writable database.

> **Database backups exclude files.** [Preserve them before a full restore](/dbms/stage/restore/).

## Moving files and data {#directions}

| Direction | Method |
|---|---|
| PC → STAGE | [PUT](/dbms/reference/command-line-tools/machsql/#put) |
| STAGE → PC | [GET](/dbms/reference/command-line-tools/machsql/#get) |
| DB server ↔ stage, stage ↔ stage | [ALTER STAGE … COPY FILE](/dbms/stage/file-actions/) |
| File → table | [VALIDATE COPY → COPY FROM FILE](/dbms/stage/transfer/#load) |

[Transfer local files with PUT and GET](/dbms/stage/transfer/) · [Upload CSV and download Parquet](/dbms/cookbook/stage-transfer/) · [Native SDK transfers](/dbms/connect/stage-transfer/)

{{< dbms-figure "stage" >}}

## Open a shared file {#shared}

If you have read access, find the owner and name in `SHOW STAGES`. Here SYS has shared PLC_DATA. To
set up a location from scratch, start with [the External sensor exercise](/dbms/stage/quick-start/).

```sql
SHOW STAGES;
SELECT * FROM '@SYS.PLC_DATA/' ORDER BY ENTRY_TYPE, RELATIVE_PATH;
SELECT * FROM READ('@SYS.PLC_DATA/part-01.csv', 'header=true') LIMIT 5;
```

Append `RELATIVE_PATH` to `@SYS.PLC_DATA/`. For HTTP(S), FTP(S) or TFTP, use a known file name. [Open the file browser](/dbms/stage/listing/#explorer)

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
| `ALTER STAGE … COPY FILE` | Creates a byte-for-byte copy. |
| `ALTER STAGE … DROP FILE` | Deletes the actual file from storage. |
| `DROP STAGE` | External retains files. Internal must be empty unless CASCADE deletes its contents. |

## Choose a task {#guides}

{{< dbms-cards >}}
stage/first|First CSV|Create a file in personal storage
stage/transfer|Upload and download|Try PUT and GET with a 38-byte CSV
stage/internal|Share files|Test grants and revocation with two users
stage/manage|External stages|Set owners and change locations
stage/storage|Storage|Local, NAS, S3 and remote servers
stage/quick-start|Sensor tutorial|Share server CSV and export Parquet
stage/listing|List files|Browse, filter and aggregate with SELECT
stage/privileges|Access control|Check effective rights and pause writes
stage/file-actions|Manage files|Copy a file and move it to another stage
stage/directory-actions|Manage directories|Compare RESTRICT and CASCADE
stage/backup|Import and back up|Prepare the CSV for chapter 09
stage/sdk|Send from an app|Files, streams and chunks
stage/usage|Storage quotas|Resolve quota errors
stage/restore|Backup and restore|What to preserve separately
stage/transfer-errors|Transfer recovery|Missing responses, cancellation and compatibility
stage/operations|Operations|Decide when to retry and check a restored stage
{{< /dbms-cards >}}

[STAGE syntax and diagrams](/dbms/sql/syntax/stage-syntax/)
