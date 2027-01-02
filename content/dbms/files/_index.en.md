---
type: dbms
title: Direct file queries and exports · DFQ/DFE
weight: 85
toc: true
description: Query files with READ and save the results with COPY TO FILE.
nextstep: files/access
---

{{< dbms_since "v9.0.0" >}} Standard

**Direct File Query (DFQ)** lets SQL read a file as a table. **Direct File Export (DFE)** writes
query results to a new file. Together they can turn selected CSV rows into a Parquet report
without an intermediate table.

Use `READ()` to inspect today’s file directly. Load the rows into a table when you need to keep
them after the file is replaced or repeatedly query several days of history.

{{< dbms-path "File processing" "Path · URI · STAGE" "DFQ · READ()" "SELECT · aggregate" "DFE · COPY TO FILE" >}}

{{< dbms-cards columns="3" >}}
files/access|① Choose a location|Local path, remote URI or shared stage
files/read|② Query · READ|Analyze files with SQL before creating a table
files/export|③ Export · COPY TO FILE|Write selected columns or aggregates to a new file
{{< /dbms-cards >}}

[Upload CSV and download Parquet](/dbms/cookbook/stage-transfer/) · [Transfer local files with PUT and GET](/dbms/stage/transfer/)

[Query CSV without a stage](/dbms/files/read/getting-started/) · [Build a report with the chapter 08 file](/dbms/files/stage-analysis/)

## Convert CSV to Parquet in personal storage {#personal}

No server folder setup is needed. Use two new file names.

```sql
COPY (SELECT CAST(42 AS LONG) AS ID) TO FILE '@~/sample.csv' FORMAT CSV;
SELECT * FROM READ('@~/sample.csv', 'header=true');
COPY (SELECT * FROM READ('@~/sample.csv', 'header=true'))
TO FILE '@~/sample.parquet' FORMAT PARQUET;
SELECT * FROM READ('@~/sample.parquet');
```

Both queries return one row with ID 42. Use [COPY FILE](/dbms/stage/file-actions/) to copy bytes unchanged.

## Read five rows and save one total {#total}

Use `sensor.csv` from the [first CSV query](/dbms/files/read/getting-started/) and the [export directory](/dbms/files/export/getting-started/#prepare-export). These paths work without a stage.

```sql
SELECT id, v FROM READ('/srv/dfq/sensor.csv') ORDER BY id;

COPY (
    SELECT COUNT(*) AS N, SUM(v) AS TOTAL FROM READ('/srv/dfq/sensor.csv')
) TO FILE '/srv/export/total.parquet' FORMAT PARQUET;

SELECT N, TOTAL FROM READ('/srv/export/total.parquet');
```

| N | TOTAL |
|---:|---:|
| 5 | 150 |

The first SELECT shows five rows. The nested SELECT produces one summary row and the final SELECT checks the saved values. For a repeat run, change both occurrences of `total.parquet`.

## Choose a SQL statement {#file-tasks}

| Purpose | SQL | Exercise |
|---|---|---|
| Copy original bytes | [ALTER STAGE … COPY FILE](/dbms/sql/syntax/stage-syntax/#file-actions) | [Backup](/dbms/stage/backup/) |
| Find a shared file | [SELECT](/dbms/sql/syntax/stage-syntax/#directory-select) | [Page through files](/dbms/stage/listing/) |
| Browse folders and filter names | [SELECT · READ](/dbms/sql/syntax/stage-syntax/#directory-select) | [Working with file listings](/dbms/stage/listing/#explorer) |
| Inspect file types and columns | [READ](/dbms/sql/syntax/read-syntax/) | [First CSV query](/dbms/getting-started/first-file/) |
| Load directly into a table | [COPY FROM FILE](/dbms/sql/syntax/copy-syntax/#copy-from) | [Match by column name](/dbms/ingestion/copy/) |
| Store only selected rows | [INSERT SELECT](/dbms/sql/syntax/dml-syntax/#insert-select) | [Use filters and aliases](/dbms/ingestion/transform/) |
| Send results to another application | [COPY TO FILE](/dbms/sql/syntax/copy-syntax/#copy-to) | [Create a file for analysis](/dbms/files/export/getting-started/) |

In the [sample packs](/assets/examples/all.zip), `sample.csv` has a header and `mqtt.csv` does not.
Their timestamp units also differ. Inspect the columns and units before reading the files.

{{< sector-links "sample" >}}

## File locations and formats {#file-locations-and-formats}

{{< dbms-cards >}}
files/read/formats|Choose an input format|CSV, JSON, Parquet, and robotics formats MCAP and LeRobot
files/export/formats|Choose a storage format|Keep types intact and store array elements separately
files/read/remote-read|Read remote files|HTTP, S3, FTP, and multiple input files
files/export/conversion|Convert formats|Copy selected columns from one file to another
{{< /dbms-cards >}}

READ takes paths as positional arguments. The SQL option strings and the user's access privileges
are separate. Check [the rules for files using the same protocol](/dbms/files/read/multiple-files/)
and [remote read privileges](/dbms/files/read/operations/) first.
