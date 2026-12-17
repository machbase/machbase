---
type: docs
title: '12.4 Per-Format Detail'
weight: 40
toc: true
aliases:
  - /dbms-9.0/dfq/formats/
---

{{< dbms_since "v9.0.0" >}}

Check the options, constraints, and combination examples of the supported formats. Even for the same
option name, the default and the permitted combinations differ per reader. Pick a format, then use
that page's quick lookup by task.

| Format | When to choose it |
|---|---|
| [CSV](./csv/) | Reads rows by combining a delimiter, header, encoding, and column types |
| [TSV](./tsv/) | Reads tab-separated input as an independent TSV format |
| [JSON](./json/) | Reads an object as one row and a top-level array as one row per element |
| [JSONL](./jsonl/) | Reads each non-empty line as a parent record |
| [PARQUET](./parquet/) | Queries while preserving the declared column types and nested STRUCT and LIST |
| [NPY](./npy/) | Forms SQL rows and columns from a NumPy array's dtype and shape |
| [NPZ](./npz/) | Selects and queries an NPY array inside a ZIP |
| [MCAP](./mcap/) | Selects the messages, topics, schemas, attachments, and metadata inside a file |
| [HDF5](./hdf5/) | Queries a single dataset, or the immediate datasets of one group bound together as columns |
| [LeRobot](./lerobot/) | Reads a LeRobot v2.1 or v3.0 directory placed on the server as a single dataset |

[Read field bytes as BINARY](../read-options/#binary-fields) ·
[Extract JPEG and PNG images from MCAP](./mcap/#mcap-images)
