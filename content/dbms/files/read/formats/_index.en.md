---
type: dbms
title: Input file formats
weight: 40
toc: true
description: Compare what constitutes a row in ten formats, from sensor logs and arrays to robot messages and training data.
nextstep: files/read/read-options
aliases:
  - /dbms/dfq/formats/
  - /dbms-9.0/dfq/formats/
---

{{< dbms_since "v9.0.0" >}}

An **input format** defines how bytes become records and fields. CSV uses delimiters and line
breaks to identify columns and rows. Parquet reconstructs rows from column values and type
metadata. These differences determine the read options and the shape of the result.

A SQL row from `READ()` has different meanings by format. One MCAP message may hold thousands of
bytes, and one JSON document may produce many rows of measurements. Before aggregating results,
identify **what each row represents** and **which object to select**.

{{< dbms-cards >}}
files/read/inspect|Inspect file contents|Find the data to select with DESC and mode=list
files/read/read-options|Combine options|Decide when to set target, project, type, and row
files/read/multiple-files|Query several days at once|Check input lists, column matching, and compression
files/export/formats|Reopen exported files|Restore NULLs and numeric arrays for each format
{{< /dbms-cards >}}

## Select an input format {#select-an-input-format}

Even identically named options can have different defaults and supported combinations across formats.
Prepare the [sensor files](/assets/dbms/en/9.0/dfq/samples.zip) on the DB server. Use the **task list**
on each page to jump to the corresponding SQL and results.

| Format | Row or object selected |
|---|---|
| [CSV](/dbms/files/read/formats/csv/) | Reads rows by combining a delimiter, header, encoding, and column types |
| [TSV](/dbms/files/read/formats/tsv/) | Reads tab-separated input as an independent TSV format |
| [JSON](/dbms/files/read/formats/json/) | Read an object as one row or a top-level array as one row per element |
| [JSONL](/dbms/files/read/formats/jsonl/) | Read each nonempty line as a parent record |
| [Parquet](/dbms/files/read/formats/parquet/) | Preserve declared column types and nested STRUCT/LIST values |
| [NPY](/dbms/files/read/formats/npy/) | Map a NumPy array to SQL rows and columns using dtype and shape |
| [NPZ](/dbms/files/read/formats/npz/) | Select and query an NPY array in a ZIP file |
| [MCAP](/dbms/files/read/formats/mcap/) | Select messages, topics, schemas, attachments, or metadata in the file. |
| [HDF5](/dbms/files/read/formats/hdf5/) | Read a dataset or combine datasets directly under a group as columns. |
| [LeRobot](/dbms/files/read/formats/lerobot/) | Read a LeRobot v2.1 or v3.0 directory on the server as one dataset. |

## Choose an output format for your input {#choose-an-output-format-for-your-input}

`READ` accepts the 10 formats above. The [8 output formats for `COPY TO FILE`](/dbms/files/export/formats/)
exclude MCAP and LeRobot. For those two inputs, select the data you need and [convert to another format](/dbms/files/export/conversion/)
or [extract image bytes in an application](/dbms/files/read/clients/#save-images).

[Read field bytes as BINARY](/dbms/files/read/read-options/#binary-fields) ·
[Extract JPEG and PNG images from MCAP](/dbms/files/read/formats/mcap/#mcap-images)
