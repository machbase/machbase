---
type: dbms-v2
title: Query and export files
weight: 80
toc: true
description: Inspect a file before creating a table, convert selected rows, or send query results to another application.
---

{{< dbms_since "v9.0.0" >}} Standard

{{< v2-figure "file" >}}

| Purpose | SQL | Exercise |
|---|---|---|
| Inspect file types and columns | [READ](/dbms-v2/sql/syntax/read-syntax/) | [First CSV query](/dbms-v2/getting-started/first-file/) |
| Load directly into a table | [COPY FROM FILE](/dbms-v2/sql/syntax/copy-syntax/#copy-from) | [Match by column name](/dbms-v2/ingestion/copy/) |
| Store only selected rows | [INSERT SELECT](/dbms-v2/sql/syntax/dml-syntax/#insert-select) | [Use filters and aliases](/dbms-v2/ingestion/transform/) |
| Send results to another application | [COPY TO FILE](/dbms-v2/sql/syntax/copy-syntax/#copy-to) | [Create a file for analysis](/dbms-v2/files/export/getting-started/) |

## File locations and formats {#file-locations-and-formats}

{{< v2-cards >}}
files/read/formats|Choose an input format|CSV, JSON, Parquet, and robotics formats MCAP and LeRobot
files/export/formats|Choose a storage format|Keep types intact and store array elements separately
files/read/remote-read|Read remote files|HTTP, S3, FTP, and multiple input files
files/export/conversion|Convert formats|Copy selected columns from one file to another
{{< /v2-cards >}}

READ takes paths as positional arguments. The SQL option strings and the user's access privileges
are separate. Check [the rules for files using the same protocol](/dbms-v2/files/read/multiple-files/)
and [remote read privileges](/dbms-v2/files/read/operations/) first.
