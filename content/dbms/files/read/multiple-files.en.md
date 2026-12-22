---
type: dbms
title: Read multiple or compressed files
weight: 60
toc: true
description: Check whether files can be read together. Match columns by name, use globs, and handle compression.
nextstep: files/read/remote-read
aliases:
  - /dbms/dfq/multiple-files/
  - /dbms-9.0/dfq/multiple-files/
---

{{< dbms_since "v9.0.0" >}}

When combining morning and afternoon readings, compare the **source locations**, **file formats**
and **column structures**. If all three are compatible, one `READ` in Machbase 9.0 Standard Edition
can calculate the daily total.

| How the files relate | Recommended approach |
|---|---|
| Two CSV files with the same header | [Supply both paths as positional arguments](#two-csv) |
| Same CSV column names in different orders | Set `header=true` and `union_by_name=true` |
| Mixed inputs such as HTTP and HTTPS or CSV and JSON | [Query separately and combine with UNION ALL](/dbms/files/read/remote-read/#https-union) |
| Duplicate values for the same date in different files | Check source files and business keys, then select the required rows explicitly |

Combining files includes every row. If the same observation appears in multiple files, it contributes
to the total each time.

## Choose an input method {#input-methods}

`READ('@SYS.LIST_LAB/logs/', 'stage.pattern=*.csv')` returns a
[file listing](/dbms/files/stage/listing/#contents). To combine local data rows, put the glob in the
path as in `READ('@SYS.LIST_LAB/logs/*.csv', 'header=true')`.

All stage paths in one input list must reference the same stage. Do not mix them with direct paths. To compare stages, [join separate READ sources](/dbms/files/stage/listing/#join).

| Path or URI | Single file | Multiple positional arguments | `sources=` | Discovery |
|---|:---:|:---:|:---:|---|
| Absolute or relative paths | O | O | O | glob |
| [One stage](/dbms/files/stage/listing/#combine) | O | O | O | Local glob, S3 Parquet prefix |
| [`file://`](/dbms/files/read/remote-read/file-http/#multi-file-uri) | O | O | O | — |
| [`http://`, `https://`](/dbms/files/read/remote-read/file-http/#multi-http) | O | O | O | — |
| [`ftp://`, `ftps://`, `tftp://`](/dbms/files/read/remote-read/ftp-tftp/#multi-ftp) | O | O | O | — |
| [`s3://`](/dbms/files/read/remote-read/s3/#s3-list) | O | O | O | [Parquet prefix](/dbms/files/read/remote-read/s3/#s3-parquet-prefix) |
| [Presigned HTTPS URLs](/dbms/files/read/remote-read/s3/#signed-list) | O | O | O | — |

**Use one access method, one format and compatible schemas within a list.** Although the table
groups them together, HTTP and HTTPS are separate methods, as are FTP and FTPS. You also cannot
mix ordinary paths with file URIs.

A `*` in a URI does not expand to a file list. RAW queries for the physical bytes of a remote file
cannot use a list. [Combine files with different access methods or formats](/dbms/files/read/remote-read/#https-union)

## Read two CSV files at once {#two-csv}

In the [remote file exercise](/dbms/files/read/remote-read/#multi-lab), `multi-1.csv` contains
IDs 1 and 2 and `multi-2.csv` contains IDs 3 and 4. Both files start with `id,v`. The following
two SQL statements return the same result.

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

Both methods return four rows. Their v values sum to 100. An explicit list is processed in the
order given. Specifying the same path twice raises an error. Equal values in different files are
retained, so duplicate rows also count toward aggregates. Set the display order with ORDER BY.

### Use a glob with ordinary paths {#use-a-glob-with-ordinary-paths}

```sql
SELECT id, v FROM READ('/tmp/dfq-read-lab/files/multi-[12].csv', 'header=true') ORDER BY id;
```

`multi-[12].csv` selects only the two intended files. `multi-*.csv` can include other sample files
in the same directory.

### Compare with the original sample files {#compare-with-the-original-sample-files}

If you extracted the [basic samples](/assets/dbms/en/9.0/dfq/samples.zip) to `/srv/dfq`, compare these
three statements.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL FROM READ(
 '/srv/dfq/part-1.csv','/srv/dfq/part-2.csv','union_by_name=true');
SELECT COUNT(*) AS N,SUM(v) AS TOTAL FROM READ(
 'sources=/srv/dfq/part-1.csv,/srv/dfq/part-2.csv','union_by_name=true');
SELECT COUNT(*) AS N,SUM(v) AS TOTAL FROM READ(
 '/srv/dfq/part-*.csv','union_by_name=true');
```

The two sample files each have 5 rows, so the aggregates are 10 and 300. Explicit lists follow
input order. Globs follow the prepared sort order. To set display order, specify ORDER BY in the
outer query. Check support for meta.source and filename in the format you use.

## Combining files by format {#format-rules}

| Format | Multiple inputs and schema rules |
|---|---|
| CSV/TSV | Match columns by name with union_by_name. Check explicit types and the missing-column policy. |
| JSON/JSONL | Combine object keys in order of first appearance. Check type and the sample range. |
| NPY/NPZ/HDF5 | Check type, shape and target compatibility |
| Parquet | Requires an identical declared schema. union_by_name=true is not supported |
| MCAP | Check message schemas and field types for the selected topic. |
| LeRobot | One root only. Multiple dataset roots cannot be combined. |

A regular multi-file read accepts up to 4,096 files. With strong consistency, the limit is 256.
A smaller reader-specific limit takes precedence. Incompatible schemas do not trigger arbitrary
column reordering or type promotion.

## External compression and compression inside a container {#external-compression-and-compression-inside-a-container}

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL FROM READ('/srv/dfq/sensor.csv.gz',
 'compression=gzip','type.v=LONG','parallel=false');
```

For CSV, TSV, JSON and JSONL, choose compression=auto/none/gzip/zstd. The corresponding readers
handle Parquet codecs, NPZ member compression, MCAP chunk compression and HDF5 filters. Avoid applying
compression=gzip to every file. External .gz wrapping is unsupported for NPY and NPZ. Physical
stored raw reads and source revisions use the bytes as stored, including compression.

Corruption may only surface as a particular range is read or decompressed. A successful partial
read with LIMIT cannot establish the integrity of the entire file or all its members.

## Validate files together {#validate-files-together}

Running [VALIDATE COPY](/dbms/sql/syntax/copy-syntax/#copy-from) on several files together
can also detect duplicates across files. `SOURCE_ROW` continues across files, while `START_LINE`
starts at 1 in each file.

`union_by_name` aligns **input columns across files**. [`BY NAME`](/dbms/sql/syntax/validate/#mapping)
in a load statement matches the SELECT result or file columns to the **columns of the destination table**.
