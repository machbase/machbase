---
type: docs
title: '13.4 Output formats'
weight: 40
toc: true
aliases:
  - /dbms-9.0/dfe/formats/
---

{{< dbms_since "v9.0.0" >}}

Each introductory example exports `mixed.csv` to its own file. Select a format for the tool that
will consume
the result.

| Format | Layout and use | Zero rows |
| --- | --- | --- |
| [13.4.1 CSV](./csv/) | Spreadsheet exchange with comma-separated fields and a header | Header only |
| [13.4.2 TSV](./tsv/) | Tab-separated text with a header for command-line tools | Header only |
| [13.4.3 JSON](./json/) | One array of objects for a JSON document reader | `[]` + LF |
| [13.4.4 JSONL](./jsonl/) | One object per line for incremental processing | 0 bytes |
| [13.4.5 PARQUET](./parquet/) | Typed columns with Zstd compression for analytics | Schema only |
| [13.4.6 NPY](./npy/) | One little-endian structured array in C order, one record per row | shape (0,) |
| [13.4.7 NPZ](./npz/) | One NPY member per column in a DEFLATE-compressed ZIP archive | Empty arrays |
| [13.4.8 HDF5](./hdf5/) | Uncompressed, chunked datasets in the root group with a shared row dimension | Empty datasets |

## Export and restore numeric arrays {#array-formats}

| Format | Array representation | READ settings |
|---|---|---|
| [CSV](./csv/#array-export), [TSV](./tsv/#array-export) | Quoted JSON array | `header=true`, `null_values=NULL`, `project.a=a`, `type.a=DOUBLE[3]` |
| [JSON](./json/#array-export), [JSONL](./jsonl/#array-export) | JSON array | `project.a=a`, `type.a=DOUBLE[3]` |
| [Parquet](./parquet/#array-export) | LIST | `format=parquet` |
| [HDF5](./hdf5/#array-export) | ARRAY / VLEN | `format=hdf5`, `group=/` |
| [NPY](./npy/#array-export) | Structured array with lengths | `format=npy` |
| [NPZ](./npz/#array-export) | values, offsets, validity, schema | `format=npz`, `arrays_as_columns=true` |

Settings refer to `a DOUBLE[3]` in the [sensor example](../types/#sensor-example). The four binary
formats preserve integer signedness and width (16, 32 or 64 bits), floating-point width (32 or 64
bits), and the declared upper bound.
For text, supply the type and upper bound to READ. Actual lengths alone do not identify the original
upper bound.

## Check all eight files

[13.1 Getting started](../getting-started/) · [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql)

Run 03-formats.sql once. From the extracted examples directory on the server, set up a Python
environment and run the verifier. Each line should end in `4 3 30 10.0`.

```bash
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
script="$PWD/python/verify_exports.py"
(cd /srv/export && python "$script")
```

[13.5 Data types and NULLs](../types/)

## Check a failed export

All eight formats require unique column names. The following example fails with INVALID_OPTION.
Change the second alias to reading and try again.

```sql
COPY (SELECT 1 AS id, 2 AS id) TO FILE '/srv/export/duplicate.json' FORMAT JSON;
```
