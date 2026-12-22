---
type: dbms
title: Share, query and export files
weight: 80
toc: true
description: Share a file location with STAGE, query it with READ and save the results with COPY.
nextstep: files/stage
---

{{< dbms_since "v9.0.0" >}} Standard

A new CSV arrives on the database server each day. An administrator shares the input directory for reading. An analyst can then query the measurements and save daily averages in a separate directory.

{{< dbms-cards columns="3" >}}
files/stage|① Share · STAGE|Name a location and grant read or write access
files/read|② Query · READ|Analyze files with SQL before creating a table
files/export|③ Export · COPY TO FILE|Write selected columns or aggregates to a new file
{{< /dbms-cards >}}

{{< dbms-figure "stage" >}}

[Follow the sensor CSV tutorial](/dbms/files/stage/quick-start/) from sharing to Parquet export. If you already have access to a server path or URI, you can use it directly without creating a stage.

## Choose a SQL statement {#file-tasks}

| Purpose | SQL | Exercise |
|---|---|---|
| Find a shared file | [LIST STAGE](/dbms/sql/syntax/stage-syntax/#list) | [Page through files](/dbms/files/stage/listing/) |
| Browse folders and filter names | [SELECT · READ](/dbms/sql/syntax/stage-syntax/#directory-select) | [Working with file listings](/dbms/files/stage/listing/#explorer) |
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
