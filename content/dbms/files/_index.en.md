---
type: dbms
title: Query and export files
weight: 80
toc: true
description: Inspect a file before creating a table, convert selected rows, or send query results to another application.
---

{{< dbms_since "v9.0.0" >}} Standard

{{< dbms-figure "file" >}}

| Purpose | SQL | Exercise |
|---|---|---|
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
