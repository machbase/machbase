---
type: dbms
title: "Connect a storage location"
weight: 30
toc: true
description: "Set up a stage on a server directory, NAS, S3 or remote URL and check which operations are supported."
nextstep: stage/quick-start
aliases:
  - /dbms/files/stage/storage/
---

{{< dbms_since "v9.0.0" >}} Standard Edition

The **database server** opens the file. Use a directory visible to the server or a base URL it can
reach. Run the examples as SYS and substitute your locations and profile names.

| Location | Read | Listing | Create file |
|---|:---:|:---:|:---:|
| Server directory or `file://` | Yes | Yes | Yes |
| NAS mounted on the server | Yes | Yes | Yes |
| S3 or compatible storage | Yes | Needs list access | Conditional |
| HTTP · HTTPS | Named files | No | No |
| FTP · FTPS · TFTP | Named files | No | No |

To create files, the storage must be writable, the stage must be in `READ WRITE` mode and the user
needs [WRITE access](/dbms/stage/privileges/#actions).

## Server directories and NAS {#local}

Specify an existing directory by its absolute path. Mount a NAS on the server first. These examples
register two separate locations.

```sql
CREATE STAGE RAW_FILES LOCATION 'file:///data/factory/plc';
CREATE STAGE ARCHIVE LOCATION '/mnt/nas/archive' READ WRITE;
SELECT * FROM '@SYS.RAW_FILES/' ORDER BY RELATIVE_PATH LIMIT 10;
```

Create parent directories before exporting. Paths outside the registered root and symbolic links are rejected.

## S3 and compatible storage {#s3}

Use the name of a [profile configured on the server](/dbms/files/read/remote-read/s3/). Keep access
keys out of SQL. A query cannot override the stage profile or connection settings.

```sql
CREATE STAGE LAKE LOCATION 's3://factory-data/production/'
    PROFILE 'factory-reader';

SELECT * FROM READ('@SYS.LAKE/2026/12/20.parquet',
                   'format=parquet') LIMIT 10;
```

Permission to read one object may not include the list access needed to browse a folder or scan a prefix.

For S3 and MinIO, a directory listing covers one level under the selected prefix. If `2026/12/`
exists, use the queries below. Add `stage.recursive=true` to search deeper. Opening a listed object
can require separate read access.

```sql
SELECT RELATIVE_PATH, ENTRY_TYPE FROM '@SYS.LAKE/2026/12/'
ORDER BY ENTRY_TYPE, RELATIVE_PATH;

SELECT COUNT(*) AS FILE_COUNT
FROM READ('@SYS.LAKE/2026/12/', 'stage.recursive=true', 'stage.pattern=*.parquet');
```

`FILE_COUNT` above counts objects. The following `COUNT(*)` with `source.mode=prefix` counts
[Parquet data rows](/dbms/files/read/remote-read/s3/#s3-parquet-prefix).

```sql
SELECT * FROM '@SYS.LAKE/2026/12/' ORDER BY RELATIVE_PATH LIMIT 20;

SELECT COUNT(*) FROM READ('@SYS.LAKE/2026/12/',
                          'format=parquet', 'source.mode=prefix');
```

S3 export requires HTTPS, a writable profile and storage supporting conditional creation. A stage
destination does not accept `MODE REPLACE` or a `target.s3.profile` override available with
[direct S3 export](/dbms/files/export/s3/).

## HTTP(S), FTP(S) and TFTP {#remote}

End the remote base URL with `/`. Omit login details, the query string and any `#` fragment. Specify
the relative path of a known file.

```sql
CREATE STAGE FEED LOCATION 'https://files.example.com/plc/';
SELECT * FROM READ('@SYS.FEED/part-01.csv', 'header=true') LIMIT 5;
```

For this stage, `SELECT * FROM '@SYS.FEED/'` returns `UNSUPPORTED_OPERATION`. To send a file with HTTPS
PUT, see the separate [direct HTTPS export](/dbms/files/export/https/) permissions and connection
settings.

[FTP connection options](/dbms/files/read/remote-read/ftp-tftp/) ·
[Drop a stage](/dbms/stage/manage/#move)

## File management support {#changes}

| Storage | ALTER STAGE file operations |
|---|---|
| Local / NAS | All seven commands. Create the parent first. Same-filesystem moves prefer an atomic rename. |
| S3 | Uses key prefixes and `/`. A zero-byte object ending in `/` marks an empty directory. |
| HTTP(S), FTP(S), TFTP | Only a single named file as a COPY FILE source. |

Copying `old/` on S3 excludes `old2/`. Ambiguous keys or missing conditional operations can block changes. [Source left after a move](/dbms/stage/operations/#partial)

## PUT / GET {#transfer}

The DB server connects to storage. Clients need no local NAS mount or S3 keys. External defaults to READ ONLY.

| STAGE | PUT | GET |
|---|---|---|
| `@~` | Owner | Owner |
| Internal / Local / NAS | READ WRITE + WRITE | READ |
| S3 / MinIO | READ WRITE + WRITE | READ |
| HTTP(S) / FTP(S) / TFTP | — | READ |

Create parent folders first for Local, NAS, personal and Internal stages. S3 uses key prefixes. SYS registers a server profile below. Require HTTPS, conditional creation and object read/write access. Listing requires list permission too.

```sql
CREATE STAGE S3_DATA LOCATION 's3://factory-data/production/'
    PROFILE 'factory-writer' READ WRITE;
GRANT READ, WRITE ON STAGE S3_DATA TO ALICE;
```

Run in machsql as ALICE. The full key is `production/2026/sensor.csv`. S3 PUT allows 10,000 parts of 16 MiB per file (156.25 GiB).

```text
PUT ./sensor.csv @SYS.S3_DATA/2026/sensor.csv;
GET @SYS.S3_DATA/2026/sensor.csv ./s3-copy.csv;
```

Read-only remote protocols require an exact file path instead of directory browsing. Use an account with READ on FEED.

```text
GET @SYS.FEED/part-01.csv ./web-copy.csv;
```

## S3 · BACKUP {#backup-destination}

An External S3 stage can be a destination for [online backups](/dbms/backup/stage/). Personal, Internal and local stages cannot. Avoid deleting backup files with ALTER STAGE. [Delete a point](/dbms/backup/cleanup/)
