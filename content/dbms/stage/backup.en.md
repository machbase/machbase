---
type: dbms
title: "Import, export and back up files"
weight: 80
toc: true
description: "Import a sensor CSV from the server and verify a copy in a second stage."
nextstep: stage/sdk
---

{{< dbms_since "v9.0.0" >}} Standard Edition

`file://` refers to the **client** in [machsql PUT and GET](/dbms/reference/command-line-tools/machsql/#transfer-paths) and to the **server** in [ALTER STAGE … COPY FILE](/dbms/stage/file-actions/#paths).

[Transfer local files with PUT and GET](/dbms/stage/transfer/)

Keep a backup of a sensor file and prepare a working copy. Complete steps 1–3 to use the same file in chapter 09.

## 1. Prepare the server directories {#prepare}

Use SYS and an existing user B. Check that SYS owns no DATA, LAB_BACKUP or REPORTS stage on this instance. Switching databases will not resolve a conflict. Download [part-01.csv](/assets/dbms/stage/part-01.csv).

Use a fresh path on the DB server. Give the server process read access to import and read/write access to the other four directories.

```bash
mkdir -p /data/lab/{import,input,backup,export,reports}
cp -n part-01.csv /data/lab/import/
```

## 2. Register locations and grant access as SYS {#register}

> **Deletion risk.** With `WRITE` alone, a user who knows a file path can delete it. `ROLLBACK` cannot undo file changes.

[06-register.sql](/assets/dbms/stage/06-register.sql)

```sql
CREATE STAGE DATA LOCATION '/data/lab/input' READ WRITE;
CREATE STAGE LAB_BACKUP LOCATION '/data/lab/backup' READ WRITE;
CREATE STAGE REPORTS LOCATION '/data/lab/reports' READ WRITE;
GRANT READ, WRITE ON STAGE DATA TO B;
GRANT READ, WRITE ON STAGE LAB_BACKUP TO B;
GRANT READ, WRITE ON STAGE REPORTS TO B;
GRANT READ ON DIRECTORY '/data/lab/import' TO B;
GRANT COPY ON DIRECTORY '/data/lab/export' TO B;
```

| Stage | Server path | Purpose |
|---|---|---|
| `@SYS.DATA` | `/data/lab/input` | Working files for analysis |
| `@SYS.LAB_BACKUP` | `/data/lab/backup` | Byte-for-byte backup |
| `@SYS.REPORTS` | `/data/lab/reports` | Report of sensor averages |

The direct `file://` paths for import and export require separate DIRECTORY grants. This exercise copies between folders on one server. To protect against server failure, put LAB_BACKUP on independent storage.

## 3. Import and back up as B {#backup}

Reconnect as B. Check that both flags are 1 for each stage. Run one statement at a time and check for `SUCCESS` after each change.

[07-backup.sql](/assets/dbms/stage/07-backup.sql)

```sql
SELECT OWNER_NAME, NAME, CAN_READ, CAN_WRITE
FROM M$SYS_STAGES WHERE OWNER_NAME = 'SYS' ORDER BY NAME;
ALTER STAGE SYS.DATA ADD DIRECTORY '2026';
ALTER STAGE SYS.DATA COPY FILE 'file:///data/lab/import/part-01.csv' TO '2026/a.csv';
ALTER STAGE SYS.DATA RENAME FILE '2026/a.csv' TO '2026/sensor.csv';
SELECT RELATIVE_PATH, SIZE_BYTES FROM '@SYS.DATA/2026/';
ALTER STAGE SYS.DATA COPY FILE '2026/sensor.csv' TO 'file:///data/lab/export/sensor.csv';
ALTER STAGE SYS.DATA COPY DIRECTORY '2026' TO '@SYS.LAB_BACKUP/2026';
SELECT RELATIVE_PATH, SIZE_BYTES FROM '@SYS.LAB_BACKUP/2026/';
```

The directory copy returns this row.

| OPERATION | SOURCE | TARGET | STATUS | MESSAGE |
|---|---|---|---|---|
| COPY DIRECTORY | `@SYS.DATA/2026` | `@SYS.LAB_BACKUP/2026` | SUCCESS | NULL |

Older `machsql` clients may show only `Altered successfully.` Use a client matching the server to see result rows. Compare both listings before retrying an operation.

Both listings should show the same size for `2026/sensor.csv`. Compare the three copies with the original on the server. Matching files produce no output.

```bash
cd /data/lab && cmp import/part-01.csv input/2026/sensor.csv &&
  cmp import/part-01.csv backup/2026/sensor.csv &&
  cmp import/part-01.csv export/sensor.csv
```

You can now practice [moving files](/dbms/stage/file-actions/) and [copying directories](/dbms/stage/directory-actions/). Both exercises preserve `2026/sensor.csv`.

**Next**　[Export sensor averages to Parquet in chapter 09](/dbms/files/stage-analysis/) before returning here. Existing destinations block a repeat run.

## 4. Remove only the working directory {#cleanup}

Verify the backup and report and close readers. Run these statements individually as B. Stop at the first error. LAB_BACKUP and REPORTS remain intact.

> **Deletion warning.** The SQL below removes the working file. ROLLBACK cannot restore it.

[09-cleanup.sql](/assets/dbms/stage/09-cleanup.sql)

```sql
ALTER STAGE SYS.DATA RENAME DIRECTORY '2026' TO 'archive';
ALTER STAGE SYS.DATA DROP FILE 'archive/sensor.csv';
ALTER STAGE SYS.DATA DROP DIRECTORY 'archive' RESTRICT;
```

## Transfer through personal space {#personal}

`file://` resolves on the DB server. Prepare `/data/import/sensor.csv` and an empty `/data/export` there. SYS should revoke only grants added for this exercise.

```sql
-- SYS
GRANT READ ON DIRECTORY '/data/import' TO USER1;
GRANT COPY ON DIRECTORY '/data/export' TO USER1;

-- USER1
ALTER STAGE @~ COPY FILE 'file:///data/import/sensor.csv' TO 'sensor.csv';
ALTER STAGE @~ COPY FILE 'sensor.csv' TO 'file:///data/export/sensor-copy.csv';

-- SYS
REVOKE READ ON DIRECTORY '/data/import' FROM USER1;
REVOKE COPY ON DIRECTORY '/data/export' FROM USER1;
```

Compare both files on the server. As USER1 remove just the test copy with `ALTER STAGE @~ DROP FILE 'sensor.csv';`.
