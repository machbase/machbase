---
type: dbms
title: Query files directly with READ
weight: 10
toc: true
description: Check column names, types, and values before loading a file into a database. Select just the data you need.
nextstep: files/read/getting-started
aliases:
  - /dbms/dfq/
  - /dbms-9.0/dfq/
---

{{< dbms_since "v9.0.0" >}}

**Direct File Query (DFQ)** exposes file contents as rows and columns in SQL. Given a CSV path,
`READ()` separates fields using the delimiter and interprets their values as SQL types. You can
then filter or aggregate those rows just as you would query a table.

[upload it with PUT](/dbms/stage/transfer/)

## Reading order {#reading-order}

{{< dbms-cards >}}
files/read/getting-started|Run your first CSV query|Prepare the file and check that five readings total 150
files/read/inspect|Inspect an unfamiliar file|Find NPZ members, HDF5 paths, and the SQL columns they produce
files/read/remote-read|Connect to remote storage|Check server URLs and privileges for HTTPS, S3, and FTP
files/read/troubleshooting|Locate missing rows|Separate source errors from target constraint violations
{{< /dbms-cards >}}

## Choose what to do with the results {#choose-destination}

{{< dbms-path "File query steps" "Server path or URI" "Inspect structure" "Select columns with READ" "Analyze with SELECT" >}}

| Desired result | Method | Check |
|---|---|---|
| Preview part of a file | [`SELECT … FROM READ(…)`](/dbms/files/read/read-options/) | Server access to the file and result types |
| Compare sensor files with stored readings | [Time join between a file and a table](/dbms/files/read/analysis-load/#read-storage-join) | Device key and reference timestamp units |
| Load a CSV directly into a table | [`VALIDATE COPY` and `COPY … FROM FILE`](/dbms/ingestion/validate-load/) | Rejected rows and actual commit status |
| Load selected rows and columns | [`INSERT … SELECT`](/dbms/files/read/analysis-load/#store-selected) | Column order, conversions, and key conflicts |
| Save a CSV as a Parquet file | [`COPY (SELECT …) TO FILE`](/dbms/files/export/conversion/) | Use different input and output paths. |
| Fetch the bytes of a camera image | [Binary data exercise](#binary-lab) | Distinguish message bodies, attachments, and raw pixels. |

If the data is in a TEXT or BINARY column, [use the SQL result as input](/dbms/files/read/sql-source/).
For options that work across files, see [multiple and compressed files](/dbms/files/read/multiple-files/).

## Contents {#contents}

| Guide | Topics |
|---|---|
| [Find a staged file](/dbms/stage/#shared) | Shared names, relative paths and access rights |
| [Getting started](/dbms/files/read/getting-started/) | Server exercise files, connection, privileges, and a first SELECT |
| [File structure and columns](/dbms/files/read/inspect/) | DESC, SOURCE MAP, schema, inspect |
| [Common READ options](/dbms/files/read/read-options/) | Input syntax, common options, return modes, types |
| [Format guides](/dbms/files/read/formats/) | Options, SQL combinations, and expected results for 10 formats |
| [Structured values and raw bytes](/dbms/files/read/extract/) | Fields, arrays, nodes, extra columns, raw chunks |
| [Multiple and compressed files](/dbms/files/read/multiple-files/) | Ordinary paths, URI lists, globs, format-specific combination rules and compression |
| [SQL results as input](/dbms/files/read/sql-source/) | TEXT and BINARY cells, schema inference, READ_INFER |
| [Analysis and table loads](/dbms/files/read/analysis-load/) | Predicates, JOINs, aggregates, TEXT, INSERT SELECT, and time JOINs between file observations and stored tables |
| [Fetch results from an application](/dbms/files/read/clients/) | Python streaming, metadata, partial reads |
| [Privileges and operations](/dbms/files/read/operations/) | Directory privileges, consistency, resources, cancellation |
| [Troubleshooting and supported features](/dbms/files/read/troubleshooting/) | Error causes, resolutions, and the format support table |
| [File URIs and remote files](/dbms/files/read/remote-read/) | Single and multiple files over file URIs, HTTP(S), FTP(S), TFTP and S3 |
| [Validate before loading and retry rejected rows](/dbms/ingestion/validate-load/) | VALIDATE COPY, BY NAME, ON ERROR IGNORE, V$INSERT_ERRORS |

Place the [sample files](/assets/dbms/en/9.0/dfq/samples.zip) on the server before starting. Each
format has task-specific examples and SQL downloads for successful queries and expected errors.

You can also download the [SQL examples by input format](/assets/dbms/dfq/sql-examples.zip).
The **last two files in each format directory demonstrate expected errors**. Check the successful
results first, then run each error example one statement at a time.

## Binary data exercise {#binary-lab}

Extract the [lab archive](/assets/dbms/en/9.0/dfq/binary/samples.zip) into an empty `/srv/dfq/binary`
on the DB server. If running Python elsewhere, extract a second copy there. The server account needs
read access.

1. Run `01-mcap-binary.sql` to compare [an individual field with the full message](/dbms/files/read/extract/#binary-or-raw). The first image field in `frame.mcap` contains just 4 sample bytes, too few to form a complete image.
2. Use `02-attachments.sql` and `03-camera.sql` to find [JPEG and PNG images](/dbms/files/read/formats/mcap/#mcap-images) in `robot.mcap` and [save them with Python](/dbms/files/read/clients/#save-images).
3. Compare [format-specific bytes](/dbms/files/read/read-options/#binary-fields) in `04-formats.sql`. `05-insert.sql` creates and drops a [lab table](/dbms/files/read/analysis-load/#camera-binary). `06-errors.sql` demonstrates [expected errors](/dbms/files/read/troubleshooting/#binary-errors).

Run the commands below from the directory where you extracted the files. If the server is on a
different host or port, specify the [connection options](/dbms/files/read/clients/#save-images).

```bash
python3 -m pip install -r requirements.txt
python3 verify_binary.py
```

`verify_binary.py` compares the bytes for each format with sample files. Use `--root` to specify
the root directory of the files read by the DB server.
