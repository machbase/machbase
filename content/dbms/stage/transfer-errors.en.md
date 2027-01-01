---
type: dbms
title: "Troubleshoot file transfers"
weight: 92
toc: true
description: "Check transfer support and reconcile a PUT with a missing response."
nextstep: stage/operations
---

{{< dbms_since "v9.0.0" >}} Standard Edition

## When a PUT response is lost {#unknown}

> **Do not retry PUT immediately after `COMPLETION_UNKNOWN`.** The server may have stored the file before the connection failed.

1. Reconnect and check the target folder using an account with READ. If you only have WRITE, ask the owner to check.

```sql
SELECT RELATIVE_PATH, SIZE_BYTES FROM '@~/inbox/'
WHERE RELATIVE_PATH = 'inbox/sensor.csv';
```

2. If present, download under a new name. Equal sizes do not guarantee equal contents.

```text
GET @~/inbox/sensor.csv ./verify-copy.csv;
```

3. Run `cmp sensor.csv verify-copy.csv` locally. If identical, skip the retry. Otherwise keep both and choose a fresh target. Even if absent, check the path and access before retrying.

## Check transfer support {#support}

Update Standard first, then the client and reconnect. Even with CMI 4.0.5 both **transfer and cancellation** must be negotiated at login. Older servers still support ordinary SQL. Cluster, Neo HTTP API and legacy .NET 2.1, 2.2 and 3.0 providers do not support these transfers. [Catalog migration](/dbms/stage/restore/#format)

| SDK | Unsupported signal |
|---|---|
| machsql / C / ODBC | `STAGE_TRANSFER_NOT_SUPPORTED` · C SQLSTATE `HYC00` |
| JDBC | `SQLFeatureNotSupportedException` · `0A000` |
| Python | `NotSupportedError` · `0A000` |
| Node.js | `err.code === 'STAGE_TRANSFER_NOT_SUPPORTED'` |
| .NET | `NotSupportedException` |
| Go | `errors.Is(err, client.ErrStageNotSupported)` |

For ERR-02010 near ON on pool return with server 8.7.4, install the JDBC driver with the pool reset compatibility fix and reopen physical connections. Transfers also require a server upgrade.

## Diagnose the cause {#errors}

| Symptom | Action |
|---|---|
| Syntax error | Check HELP PUT and HELP GET in machsql. Use the SDK API in apps. |
| STAGE_TRANSFER_BUSY | Finish APPEND or the transfer, or use a separate connection. |
| DESTINATION_EXISTS | The PUT target exists. Choose a new stage name for the file. |
| FILE_ALREADY_EXISTS | The machsql GET target exists. Choose a new local file name. |
| FILE_NOT_FOUND | Check the source and the destination parent. PUT does not create directories. |
| STAGE_TRANSFER_CANCELLED | Check the destination and [reserved bytes](/dbms/stage/usage/#quota) after cancellation. |
| ACCESS_DENIED | Check the owner, grants, mode and storage permissions. |
| STAGE_QUOTA | [Check owner usage and reservations](/dbms/stage/usage/) |

## Cancellation and temporary files {#cancel}

Use Ctrl+C in machsql, `cancelStageTransfer()` in JDBC, `cancel()` in Python DB-API and Node.js, or cancel the Go context. Also unblock any pending I/O in caller-supplied streams.

File GET needs temporary-file access in the target folder and some SDKs require hard links. After forced termination wait for all transfers to stop before removing only their temporary files. Restart cleans unfinished managed files. Configure S3 lifecycle cleanup for incomplete multipart uploads.
