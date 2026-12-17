---
type: docs
title: '12.6 Several Files and Compressed Files'
weight: 60
toc: true
aliases:
  - /dbms-9.0/dfq/multiple-files/
---

{{< dbms_since "v9.0.0" >}}

In Machbase 9.0, one `READ` can query multiple files that use the same access method. For example,
count readings and sum values across daily files without loading them into tables.

## Choose an input method {#input-methods}

| Path or URI | Single file | Multiple positional arguments | `sources=` | Discovery |
|---|:---:|:---:|:---:|---|
| Absolute or relative paths | O | O | O | glob |
| [`file://`](../remote-read/file-http/#multi-file-uri) | O | O | O | — |
| [`http://`, `https://`](../remote-read/file-http/#multi-http) | O | O | O | — |
| [`ftp://`, `ftps://`, `tftp://`](../remote-read/ftp-tftp/#multi-ftp) | O | O | O | — |
| [`s3://`](../remote-read/s3/#s3-list) | O | O | O | [Parquet prefix](../remote-read/s3/#s3-parquet-prefix) |
| [Presigned HTTPS URLs](../remote-read/s3/#signed-list) | O | O | O | — |

**Use one access method, one format and compatible schemas per list.** HTTP and HTTPS are distinct
schemes even though they share a table row. The same applies to FTP and FTPS. Keep ordinary paths
separate from file URIs.

An asterisk in a URI is literal. Remote physical RAW reads take a single input. [Combine different formats or schemes](../remote-read/#https-union)

## Read two CSV files together {#two-csv}

In the [remote read lab](../remote-read/#multi-lab), `multi-1.csv` holds IDs 1 and 2, and `multi-2.csv` holds 3 and 4. Both have an `id,v` header. The two statements return the same rows.

```sql
SELECT id, v
FROM READ(
    '/tmp/dfq-read-lab/files/multi-1.csv',
    '/tmp/dfq-read-lab/files/multi-2.csv',
    'header=true'
)
ORDER BY id;

SELECT id, v
FROM READ(
    'sources=/tmp/dfq-read-lab/files/multi-1.csv,/tmp/dfq-read-lab/files/multi-2.csv',
    'header=true'
)
ORDER BY id;
```

| id | v |
|---:|---:|
| 1 | 10 |
| 2 | 20 |
| 3 | 30 |
| 4 | 40 |

An explicit list is processed in the given order. Repeating a path is an error. Equal rows from
distinct files are retained and count toward aggregates. Use ORDER BY to control display order.

### Use a glob with ordinary paths

```sql
SELECT id, v FROM READ('/tmp/dfq-read-lab/files/multi-[12].csv', 'header=true') ORDER BY id;
```

`multi-[12].csv` selects just the two files. The broader `multi-*.csv` can also match other lab files.

### Compare with the original sample files

For the [basic samples](/assets/dbms-9.0/dfq/samples.zip) extracted under `/srv/dfq`, compare these three statements.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL FROM READ(
 '/srv/dfq/part-1.csv','/srv/dfq/part-2.csv','union_by_name=true');
SELECT COUNT(*) AS N,SUM(v) AS TOTAL FROM READ(
 'sources=/srv/dfq/part-1.csv,/srv/dfq/part-2.csv','union_by_name=true');
SELECT COUNT(*) AS N,SUM(v) AS TOTAL FROM READ(
 '/srv/dfq/part-*.csv','union_by_name=true');
```

The two sample files have 5 rows each, so the aggregates are 10 and 300. An explicit list uses the
input order and a glob the prepared sort order. When you need a particular display order, specify an
outer ORDER BY.
Check per-format support for meta.source and filename per file as well.

## Combining files by format {#format-rules}

| Format | Several inputs and the schema policy |
|---|---|
| CSV/TSV | Combines by name with union_by_name. Check the explicit type and missing-column policy |
| JSON/JSONL | Combines object keys in order of first appearance. Check type and the sample range |
| NPY/NPZ/HDF5 | Check the compatibility conditions of type, shape, and the selection target |
| Parquet | Requires an identical declared schema. union_by_name=true is not supported |
| MCAP | Check message schemas and field types for the selected topic. |
| LeRobot | A single root. Combining several dataset roots is not supported |

An ordinary multi-file input allows up to 4,096 files and a strong source set up to 256, and the
smaller limit of the reader prevails. When the schemas are incompatible, column names are never
rearranged nor types promoted arbitrarily.

## External Compression versus Compression inside a Container

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL FROM READ('/srv/dfq/sensor.csv.gz',
 'compression=gzip','type.v=LONG','parallel=false');
```

CSV/TSV and JSON/JSONL use compression=auto/none/gzip/zstd.
The Parquet codec, NPZ member compression, MCAP chunk compression, and HDF5 filters are handled by
each container's reader; do not attach the common compression=gzip indiscriminately. External .gz
wrapping of NPY and NPZ is not supported. Physical stored raw and the source revision are based on
the compressed stored bytes.

Corruption can surface only within the range that was read or decompressed. Successfully reading a
part with LIMIT does not confirm the integrity of the whole file or every member.

## Validate files together

Validate files together with [COPY FROM FILE](../../reference/sql/syntax/copy-syntax/#copy-from) to catch cross-file key collisions.
`SOURCE_ROW` continues across files.
`START_LINE` starts at 1 in each file.
