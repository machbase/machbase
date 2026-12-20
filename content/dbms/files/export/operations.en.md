---
type: dbms
title: COPY privileges and temporary space
weight: 110
toc: true
description: Check permissions to read the source, write the destination, and read back the file. Check available temporary space.
nextstep: files/export/troubleshooting
aliases:
  - /dbms/dfe/operations/
  - /dbms-9.0/dfe/operations/
---

{{< dbms_since "v9.0.0" >}}

Even if you can display the query result, you need separate privileges to write a new file. SYS
should grant an existing user in the current database access only to the paths the user needs.
Prepared statements recheck privileges on every execution.

| Operation | Source privileges | Destination privileges |
|---|---|---|
| [Export to a stage](/dbms/files/stage/quick-start/#export) | Table SELECT or source stage READ | READ WRITE mode and WRITE on the destination stage |
| Export query results from a table or view | SELECT | COPY on the target DIRECTORY or ENDPOINT |
| Convert between file formats | [Source READ](/dbms/files/read/operations/) | COPY on a direct destination or WRITE on a stage |
| Read an exported file again | READ on the file just saved | None |
| Load a table with `COPY FROM FILE` | READ on the file | [INSERT on the target table](/dbms/files/read/operations/#load-access) |

Local files also require operating system permissions for the server account. Remote objects require
permissions from the storage service.

WRITE on a stage and COPY on a direct path are independent. Both require write access in the underlying storage.

DIRECTORY covers the absolute directory and its descendants. ENDPOINT matches the HTTPS scheme,
host, effective port and credential source. The default port is 443. Omit paths, queries and host
patterns. Enforce object key restrictions at the storage service.

## Grant only the required access {#grant-only-the-required-access}

The script includes statements that both grant and revoke privileges. `exporter` is an example
account for the exercise. **Do not run the whole file at once.**

[08-privileges.sql](/assets/dbms-9.0/dfe/sql/08-privileges.sql)

Run only the statements for the intended destinations. For S3, match PROFILE or USING ENVIRONMENT
to the server configuration. HTTPS PUT uses neither clause.

```sql
GRANT READ ON DIRECTORY '/srv/export' TO exporter;
GRANT COPY ON DIRECTORY '/srv/export' TO exporter;
GRANT COPY ON ENDPOINT 'https://upload.example:443' TO exporter;
GRANT COPY ON ENDPOINT 'https://sensor-archive.s3.ap-northeast-2.amazonaws.com:443' PROFILE 'archive-writer' TO exporter;
GRANT COPY ON ENDPOINT 'https://storage.example:9443' USING ENVIRONMENT TO exporter;
```

## Revoke the grants used in the exercise {#revoke-the-grants-used-in-the-exercise}

[Export as the user](/dbms/files/export/getting-started/#save-and-read-back-one-row) and verify the result.
Then run only the statements that revoke privileges added for this exercise. Keep any existing
privileges used by other jobs.

```sql
REVOKE READ ON DIRECTORY '/srv/export' FROM exporter;
REVOKE COPY ON DIRECTORY '/srv/export' FROM exporter;
REVOKE COPY ON ENDPOINT 'https://upload.example:443' FROM exporter;
REVOKE COPY ON ENDPOINT 'https://sensor-archive.s3.ap-northeast-2.amazonaws.com:443' PROFILE 'archive-writer' FROM exporter;
REVOKE COPY ON ENDPOINT 'https://storage.example:9443' USING ENVIRONMENT FROM exporter;
```

## Temporary storage and cancellation {#temporary-storage-and-cancellation}

`READ_REMOTE_MAX_SPOOL_BYTES` limits how much temporary storage a single statement can use at once.
The default is 1,000,000,000,000 bytes. The total under `DBS_PATH` includes remote READ input,
NPY, NPZ, and HDF5 working files, and HTTPS output. Check the free space on the destination file
system as well.

On failure or cancellation, the server cleans up temporary files and requests cancellation of any
multipart upload in progress. If completion is uncertain, inspect the remote object before
retrying.

[Write objects to S3](/dbms/files/export/s3/) · [HTTPS PUT](/dbms/files/export/https/)
· [Troubleshooting and supported features](/dbms/files/export/troubleshooting/)
