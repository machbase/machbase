---
type: dbms
title: Output formats and verification
weight: 40
toc: true
description: Compare eight file layouts, including empty results. Run the same aggregation in SQL and Python on a sensor file.
nextstep: files/export/types
aliases:
  - /dbms/dfe/formats/
  - /dbms-9.0/dfe/formats/
---

{{< dbms_since "v9.0.0" >}}

An **output format** determines how a file represents column names, types and values. CSV
carries rows as text, so the reader needs matching rules for numbers and timestamps. Parquet
stores data by column and carries type information with it.

Your equipment report needs to preserve **measured zeros and NULLs**, **dates and times**, and **numeric array lengths**
when read back. Choose a format that both the receiving tool and the data support.

| How you will use the result | Format to consider |
|---|---|
| Inspect rows and columns as text | CSV or TSV. Check delimiters and quoting first. |
| Send one document to a web service or process it line by line | JSON for a whole document, JSONL for individual records |
| Preserve SQL NULL and fixed-point values | Parquet. The reader needs Arrow support. |
| Analyze a single array or one array per column in Python | NPY for one structured array, NPZ for per-column NPY files |
| Store numeric waveforms and validity by dataset | HDF5. Check the array mask and actual length. |

## When a query returns no rows {#empty-output}

A successful export can contain no rows. The file is still created after `No row saved.`. Compare
it with the empty output for its format in the table below.

| Format | Structure and purpose | 0 rows |
| --- | --- | --- |
| [CSV](/dbms/files/export/formats/csv/) | Spreadsheet exchange with comma-separated fields and a header | Header only |
| [TSV](/dbms/files/export/formats/tsv/) | Tab-separated text with a header for command-line tools | Header only |
| [JSON](/dbms/files/export/formats/json/) | One array of objects for tools that read entire JSON documents | `[]` + LF |
| [JSONL](/dbms/files/export/formats/jsonl/) | Process one object per line in sequence | 0 bytes |
| [Parquet](/dbms/files/export/formats/parquet/) | Typed columns with Zstd compression for analytics | Schema only |
| [NPY](/dbms/files/export/formats/npy/) | Little-endian structured array in C order with one record per row | shape (0,) |
| [NPZ](/dbms/files/export/formats/npz/) | A ZIP archive with one DEFLATE-compressed NPY file per column | Empty array |
| [HDF5](/dbms/files/export/formats/hdf5/) | Uncompressed, chunked datasets in the root group with a shared row dimension | Empty datasets |

## Export and restore numeric arrays {#array-formats}

| Format | Array representation | READ settings |
|---|---|---|
| [CSV](/dbms/files/export/formats/csv/#array-export), [TSV](/dbms/files/export/formats/tsv/#array-export) | Quoted JSON array | `header=true`, `null_values=NULL`, `project.a=a`, `type.a=DOUBLE[3]` |
| [JSON](/dbms/files/export/formats/json/#array-export), [JSONL](/dbms/files/export/formats/jsonl/#array-export) | JSON array | `project.a=a`, `type.a=DOUBLE[3]` |
| [Parquet](/dbms/files/export/formats/parquet/#array-export) | LIST | `format=parquet` |
| [HDF5](/dbms/files/export/formats/hdf5/#array-export) | ARRAY / VLEN | `format=hdf5`, `group=/` |
| [NPY](/dbms/files/export/formats/npy/#array-export) | Structured array with lengths | `format=npy` |
| [NPZ](/dbms/files/export/formats/npz/#array-export) | values, offsets, validity, schema | `format=npz`, `arrays_as_columns=true` |

The [sensor example](/dbms/files/export/types/#sensor-example) uses `a DOUBLE[3]`. All 4
binary formats retain integer signedness and widths of 16, 32, and 64 bits, floating-point widths
of 32 and 64 bits, and the declared array limit. Text formats only record actual length, so specify
the original type and limit in READ.

## Check all eight files {#check-all-eight-files}

Save `mixed.csv` in several formats, then read each one from Python. The `sensor.*` files used
for [sensor arrays](/dbms/files/export/#array-lab) are different. Here, the two **scalar columns** `id`
and `v` are stored in `out.*` files.

[Getting started](/dbms/files/export/getting-started/) · [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql)

Run `03-formats.sql` from the [example bundle](/assets/dbms-9.0/dfe/sql-examples.zip) once. Choose
an empty directory to avoid conflicts with files from the individual format exercises. On the server,
change to the directory where you extracted the examples and run the following command.

```bash
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
script="$PWD/python/verify_exports.py"
(cd /srv/export && python "$script")
```

The line for each of the eight formats should end with `4 3 30 10.0`. ID 2 has a NULL reading,
leaving three values for the aggregate. The 0 at ID 4 counts toward the mean. If the row count
matches but the mean differs, review [types and NULL handling](/dbms/files/export/types/).

## Check a failed export {#check-a-failed-export}

All 8 formats require unique column names. The following statement fails with INVALID_OPTION. Rename
the second alias to reading and try again.

```sql
COPY (SELECT 1 AS id, 2 AS id) TO FILE '/srv/export/duplicate.json' FORMAT JSON;
```
