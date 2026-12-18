---
type: dbms-v2
title: Input file formats
weight: 40
toc: true
original: /dbms/dfq/formats/
description: Compare what constitutes a row in ten formats, from sensor logs and arrays to robot messages and training data.
nextstep: files/read/read-options
---

{{< dbms_since "v9.0.0" >}}

A SQL row from `READ()` has different meanings by format. One MCAP message may hold thousands of
bytes, and one JSON document may produce many rows of measurements. Before aggregating results,
identify **what each row represents** and **which object to select**.

{{< v2-cards >}}
files/read/inspect|Inspect file contents|Find the data to select with DESC and mode=list
files/read/read-options|Combine options|Decide when to set target, project, type, and row
files/read/multiple-files|Query several days at once|Check input lists, column matching, and compression
files/export/formats|Reopen exported files|Restore NULLs and numeric arrays for each format
{{< /v2-cards >}}

## Select an input format {#select-an-input-format}

Even identically named options can have different defaults and supported combinations across formats.
Prepare the [sensor files](/assets/dbms-v2/en/9.0/dfq/samples.zip) on the DB server. Use the **task list**
on each page to jump to the corresponding SQL and results.

| Format | Row or object selected |
|---|---|
| [CSV](/dbms-v2/files/read/formats/csv/) | Reads rows by combining a delimiter, header, encoding, and column types |
| [TSV](/dbms-v2/files/read/formats/tsv/) | Reads tab-separated input as an independent TSV format |
| [JSON](/dbms-v2/files/read/formats/json/) | Read an object as one row or a top-level array as one row per element |
| [JSONL](/dbms-v2/files/read/formats/jsonl/) | Read each nonempty line as a parent record |
| [Parquet](/dbms-v2/files/read/formats/parquet/) | Preserve declared column types and nested STRUCT/LIST values |
| [NPY](/dbms-v2/files/read/formats/npy/) | Map a NumPy array to SQL rows and columns using dtype and shape |
| [NPZ](/dbms-v2/files/read/formats/npz/) | Select and query an NPY array in a ZIP file |
| [MCAP](/dbms-v2/files/read/formats/mcap/) | Select messages, topics, schemas, attachments, or metadata in the file. |
| [HDF5](/dbms-v2/files/read/formats/hdf5/) | Read a dataset or combine datasets directly under a group as columns. |
| [LeRobot](/dbms-v2/files/read/formats/lerobot/) | Read a LeRobot v2.1 or v3.0 directory on the server as one dataset. |

## Choose an output format for your input {#choose-an-output-format-for-your-input}

`READ` accepts the 10 formats above. The [8 output formats for `COPY TO FILE`](/dbms-v2/files/export/formats/)
exclude MCAP and LeRobot. For those two inputs, select the data you need and [convert to another format](/dbms-v2/files/export/conversion/)
or [extract image bytes in an application](/dbms-v2/files/read/clients/#save-images).

[Read field bytes as BINARY](/dbms-v2/files/read/read-options/#binary-fields) ·
[Extract JPEG and PNG images from MCAP](/dbms-v2/files/read/formats/mcap/#mcap-images)
