---
type: dbms
title: Choose a path or stage
weight: 5
toc: true
description: "Choose a local path, a remote URI or a shared stage."
nextstep: files/read
---

{{< dbms_since "v9.0.0" >}} Standard Edition

The database server opens the file. Direct access to a path or URI lets you work without registering a stage.

| Location | READ input | COPY TO FILE output |
|---|---|---|
| Local / NAS | READ ON DIRECTORY | COPY ON DIRECTORY |
| HTTPS / S3 | READ ON ENDPOINT | COPY ON ENDPOINT |
| [USER](/dbms/stage/personal/) | `@~/a.csv` | `@~/b.csv` |
| [Internal](/dbms/stage/internal/) | `@REPORTS/a.csv` · READ | `@REPORTS/b.csv` · WRITE |
| [External](/dbms/stage/manage/) | `@SYS.DATA/a.csv` · READ | `@SYS.REPORTS/b.csv` · WRITE |

## Start with a server path {#local}

Use the [CSV exercise](/dbms/files/read/getting-started/) data. The five rows total 150.

```sql
SELECT COUNT(*) AS N, SUM(v) AS TOTAL FROM READ('/srv/dfq/sensor.csv');
```

## Remote URI {#remote}

Replace the example URL with a real [remote file](/dbms/files/read/remote-read/). Check network access from the server and storage credentials in addition to database grants.

```sql
SELECT * FROM READ('https://example.com/sensor.csv', 'header=true') LIMIT 5;
```

## Read and write by shared name {#shared}

As B in the [chapter 08 exercise](/dbms/stage/backup/#backup), include the owner SYS. `@DATA` would look for a stage owned by B.

```sql
SHOW STAGES;
SELECT RELATIVE_PATH FROM '@SYS.DATA/2026/' ORDER BY RELATIVE_PATH LIMIT 10;
SELECT * FROM READ('@SYS.DATA/2026/sensor.csv', 'header=true');
COPY (
    SELECT NAME, VALUE FROM READ('@SYS.DATA/2026/sensor.csv', 'header=true')
    WHERE NAME = 'M1'
) TO FILE '@SYS.REPORTS/m1.parquet' FORMAT PARQUET;
SELECT COUNT(*) FROM READ('@SYS.REPORTS/m1.parquet');
```

COUNT returns 2. Change both occurrences of the report name before repeating. Input and output may use different location types.

## STAGE · PUT / GET {#stage-transfer}

{{< dbms_since "v9.0.0" >}} Standard Edition

`file://` refers to the **client** in [machsql PUT and GET](/dbms/reference/command-line-tools/machsql/#transfer-paths) and to the **server** in [ALTER STAGE … COPY FILE](/dbms/stage/file-actions/#paths).

[Transfer local files with PUT and GET](/dbms/stage/transfer/) · [Native SDK transfers](/dbms/connect/stage-transfer/)
