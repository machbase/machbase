---
type: docs
title: '12.11 Troubleshooting and Support Scope'
weight: 110
toc: true
aliases:
  - /dbms-9.0/dfq/troubleshooting/
---

{{< dbms_since "v9.0.0" >}}

Read the error name together with the stage it arose in, the file, the target, and the row. Before
skipping errors indiscriminately or forcing success by changing the type to VARCHAR, confirm what
the original data means.

| Symptom or error | What to check and how to resolve |
|---|---|
| ACCESS_DENIED | Check the executing user's privileges on the catalog's directory or the remote endpoint |
| IO_ERROR | Check the server OS permissions, the server path, and whether it is a regular file |
| UNSUPPORTED_FORMAT | Check the actual format and the reader's support. Diagnose by stating format explicitly |
| UNSUPPORTED_ENCODING | Check the source encoding. A UTF-32 BOM and the like are unsupported, so convert before loading |
| INVALID_OPTION | Check the option spelling, case, permitted mode, value, and duplicates |
| OPTION_CONFLICT | Check for mixing positional/source/sources, and for duplicates with profile-fixed options |
| UNKNOWN_TARGET | Check that you used the target name `mode=list` returned, exactly as given |
| ROW_NOT_FOUND | Check that the parent row `row` points at exists. It is not an ordinal after WHERE or sorting |
| SCHEMA_UNAVAILABLE | Check for an empty input, an insufficient sample, or the target selection. Supply an explicit schema or a larger sample |
| SCHEMA_CHANGED / SCHEMA_MISMATCH | Check the structure, the types across several files, and the selection target, then prepare again |
| NATIVE_VALUE_UNREPRESENTABLE | Check the native representation boundaries: reserved NULL values, length, dtype, NUL, and so on |
| FIELD_NOT_FOUND / MISSING_VALUE | Check the original path and the output alias, and absent fields and array positions |
| CORRUPT_DATA | Check the source framing, compression, CRC, and format structure. Corruption is not a normal empty result |
| LIMIT_EXCEEDED | Check the record, column, decompression, and task budgets. Make use of chunks and selected fields |
| SOURCE_CHANGED / MAPPING_CHANGED | Check the re-query token against the actual source and the parsing settings |
| SNAPSHOT_UNAVAILABLE | Check the lifetime and privileges of the server, DB, context, and source address |
| CANCELED | Aborted by a query cancellation or a closed connection. A partial result is not treated as success |

The meaning of each code is collected in
[READ Error Codes](/dbms/reference/error-codes/#read-error-codes).

## MCAP counts and message body errors {#mcap-decode-errors}

**A message count alone does not establish that every body is valid.** The [counting lab](../formats/mcap/#count-messages) file `invalid-length.mcap` contains one message whose array declares eight bytes but holds four. Execute each statement separately.

```sql
SELECT COUNT(*) AS n
FROM READ(
    '/srv/dfq/mcap-count/invalid-length.mcap', 'format=mcap', 'topic=/frame'
);

SELECT COUNT(*) AS n
FROM READ(
    '/srv/dfq/mcap-count/invalid-length.mcap', 'format=mcap', 'topic=/frame',
    'decode=auto'
);

SELECT COUNT(*) AS n
FROM READ(
    '/srv/dfq/mcap-count/invalid-length.mcap', 'format=mcap', 'topic=/frame',
    'decode=none'
);
```

| Setting | Result for this file |
|---|---|
| Omitted | `CORRUPT_DATA` |
| `decode=auto` | 1 |
| `decode=none` | 1 |

The default query checks the CDR array bounds. `decode=auto` exposes decoding status on the common
message row. `decode=none` skips the body. If you need the content, query the required fields and
check the results and errors.

This distinction concerns body errors. Check the source file for container, CRC or message index
corruption. Finish by counting the valid `frame.mcap` again and confirming 201.

[06-errors.sql](/assets/dbms-9.0/dfq/mcap-count/06-errors.sql)

## Troubleshoot BINARY queries and image files {#binary-errors}

Run `06-errors.sql` from the [binary lab](../#binary-lab) one statement at a time. Both return
`ERR-02848`. The first query requests an entire Parquet LIST. The second reaches 4,000 elements in
message two, exceeding the bound of 16.

```sql
SELECT items
FROM READ(
    '/srv/dfq/binary/samples/sensor.parquet', 'format=parquet',
    'type.items=BINARY'
);

SELECT d
FROM READ(
    '/srv/dfq/binary/frame.mcap', 'format=mcap', 'topic=/frame',
    'project.d=data', 'type.d=DOUBLE[16]'
)
LIMIT 2;
```

| Symptom | Action |
|---|---|
| `NATIVE_VALUE_UNREPRESENTABLE` | Select a child field with a recoverable representation or omit the type. |
| `LIMIT_EXCEEDED` | Use `DOUBLE[4000]` in this example. For BINARY, check [value and reader limits](../operations/#binary-size). |
| JPEG or PNG cannot be opened | Save just the `data` bytes with the [SDK](../clients/#save-images). Check for a CDR header or hex text. |
| No attachments | Check the [camera topic](../formats/mcap/#mcap-images) as well. |
| `sensor_msgs/msg/Image` | Interpret raw pixels using `width`, `height`, `encoding` and `step`. |
| Video does not play | For H.264 messages, check frame order, codec and container. |
| Incomplete data | Compare SDK length with `LENGTH` and attachment `SIZE`. Inspect the source for invalid CDR lengths. |

## When one file in a list fails {#multi-errors}

`source[2]` identifies the second file in the input list. Run these three statements separately from `multi-errors.sql` in the [lab](../remote-read/#multi-lab).

```sql
SELECT *
FROM READ(
    's3://dfq-lab-data/multi-1.csv',
    's3://dfq-lab-data/multi-2.parquet',
    'header=true',
    'source.s3.profile=dfq-lab',
    'source.tls.ca_file=/tmp/dfq-read-lab/ca.pem'
);

SELECT *
FROM READ(
    's3://dfq-lab-data/multi-1.csv',
    's3://dfq-lab-data/multi-unknown.bin',
    'header=true',
    'source.s3.profile=dfq-lab',
    'source.tls.ca_file=/tmp/dfq-read-lab/ca.pem'
);

SELECT *
FROM READ(
    's3://dfq-lab-data/multi-1.parquet',
    's3://dfq-lab-data/multi-bad.parquet',
    'format=parquet',
    'source.s3.profile=dfq-lab',
    'source.tls.ca_file=/tmp/dfq-read-lab/ca.pem'
);
```

| Error | Cause and action |
|---|---|
| `UNSUPPORTED_FORMAT` · `source[2] format parquet is incompatible with csv` | [Read CSV and Parquet separately and combine with UNION ALL](../remote-read/#https-union). |
| `UNSUPPORTED_FORMAT` · `source[2] format unknown or ambiguous` | Inspect the second object. Set `format=` only if all files share a format. |
| `CORRUPT_DATA` | `format=parquet` does not convert files. Replace the damaged second object. |

For `INVALID_OPTION`, check for mixed schemes or duplicate paths. For `OPTION_CONFLICT`, check for repeated `sources=` options. For `SCHEMA_UNAVAILABLE`, review the [format rules](../multiple-files/#format-rules).

For `ACCESS_DENIED`, check [permissions for each endpoint and credential](../operations/#list-privileges). For `IO_ERROR` with HTTP 404, check the file path. Retry each file alone with the same options to isolate the failure.

## Support Table

| Format | Main targets | Arrays and nesting | Key constraints |
|---|---|---|---|
| CSV/TSV | rows | String cells are not structured automatically | Encoding, types, and the record budget |
| JSON/JSONL | rows/document | Objects and arrays | Distinguish records from physical lines and parent rows |
| Parquet | rows | STRUCT/LIST/MAP | Several files require an identical declared schema |
| NPY/NPZ | rows / arrays | dtype and shape | Rows along the first axis; NPZ member selection |
| MCAP | messages/topics/schemas/attachments/metadata | Parsing of the supported payloads | Does not imply every message codec and sensor type |
| HDF5 | dataset/group | dtype, shape, compound | External links, VDS, and plugins are excluded |
| LeRobot | steps/episodes/tasks/media | Arrays and media references | A single v2.1 or v3.0 root; media decoding is excluded |

DFQ is a Standard Edition feature. It does not imply distributed file reading on Cluster.
Confirm the supported readers and options through that server build's HELP, inspect, capabilities,
and the per-format descriptions.
The presence of the Arrow library does not mean a standalone Arrow file reader is provided.
Do not add planned or adjacent formats such as YAML, ROS bag, or Zarr to the support list.

Use on_error=skip only to recover from errors in complete records on the readers that support it.
Parquet and LeRobot do not permit skip, and I/O, resource, cancellation, and corruption whose
boundaries cannot be recovered abort the query.

Keep the error examples in [the per-format detail](../formats/) separate from the working files.

## Execution Environment

On Linux x86-64 and ARM64, macOS x86-64 and ARM64, and Windows UCRT64 in the Standard distribution,
use a package that includes the readers you need. Parquet, LeRobot, and HDF5 require a package with
those readers enabled. Do not assume the same file and distributed execution support on Cluster.
On Windows, use a server absolute path including the drive. The per-format codec, plugin, and media
support scope does not widen on the strength of a platform name alone.

The Linux Parquet distribution targets glibc 2.17 or later and the HDF5 distribution glibc 2.27 or
later. The macOS distributions of those readers target 11.0 or later. Confirm whether the package
you actually installed includes the reader.

## Resolving Remote READ Errors {#remote-read-errors}

| Symptom | What to check and do |
|---|---|
| `INVALID_OPTION` or an option conflict | Check the address scheme, the `source=` notation, and the per-protocol options. For example, remove `source.ftp.tls=none` under `ftps://`. |
| `ACCESS_DENIED` | Check the executing user's actual scheme, host, and port, and where the credentials came from. Check the translated S3 address, the VIEW's executor, the redirect destination, and any recent REVOKE as well. |
| A missing AWS region, profile, or key, or a .netrc misconfiguration | Check the server's files, environment variables and key pairs, temporary tokens, and the machine entry for the target FTP host. Do not mix keys from different sources. |
| HTTP 403 or an expired presigned URL | Check the access rights, the signing region, and the server clock, and obtain a new URL once it expires. |
| HTTP 404 | Check the file path, the bucket and object key, the percent-encoding, and the actual endpoint. |
| An HTTPS or FTPS certificate error | Check the trusted CA and the name and validity period of the server certificate. |
| `SOURCE_CHANGED` | Check that the expected SHA-256 matches the remote source. When you must read a new source, run with the re-discovered revision. |
| `LIMIT_EXCEEDED` or `IO_ERROR` | Check the total source file size, the per-statement limit, and the write permission and free space of DBS_PATH. Inspect aborted transfers and incomplete responses too. |

The `/tmp/dfq-read-lab/sql/errors.sql` created by the exercise service compares a missing target
file, a wrong TLS option and CA file, a revision mismatch, and a wrong S3 option.
Confirm the working queries first and run the error SQL statement by statement.

## DFE · COPY

READ accepts 10 input formats. COPY supports 8 output formats. MCAP and LeRobot are input only.

[13.12 Troubleshooting and limits](/dbms/dfe/troubleshooting/)

## Correct rejected rows {#load-errors}

[12.13](../validate-load/) · [V$INSERT_ERRORS](../../reference/system-catalog/virtual-table-full/#insert-errors)

Locate records by SOURCE and START_LINE.
One record can span several lines.
When joins, sorting or aggregation obscure the source, check SELECT_ROW and the key.

| REASON | Action |
|---|---|
| EMPTY_UNSUPPORTED | Use a new TRANSACTION table or convert missing data |
| NOT_NULL_VIOLATION | Check required values and NULL options |
| INVALID_NUMBER, OUT_OF_RANGE | Check numeric format, range and reserved values |
| VALUE_TOO_LONG | Check UTF-8 byte length. Error collection rejects oversized values without clipping |
| COLUMN_COUNT_MISMATCH | Check delimiters, quotes and missing fields |
| INVALID_DATETIME, INVALID_IP, INVALID_JSON | Correct the date, IP or JSON format |
| DUPLICATE_KEY | TARGET identifies an existing key, INPUT an earlier accepted key |
| TAG_LIMIT_VIOLATION, TAG_NOT_FOUND | Check bounds and registration requirements |

```sql
SELECT SELECT_ROW, COLUMN_NAME, DUPLICATE_SOURCE, CONFLICT_SELECT_ROW
FROM V$INSERT_ERRORS
WHERE REASON = 'DUPLICATE_KEY'
ORDER BY ERROR_NO;
```

Duplicate checks retain accepted keys in memory.
Check `MAX_QPX_MEM` and account for cross-file duplicates if you split the load.
