---
type: dbms
title: Troubleshoot file queries and missing rows
weight: 110
toc: true
description: Locate rejected input rows and distinguish format errors, conversion failures, target constraints, and remote access issues.
nextstep: ingestion/validate-load
aliases:
  - /dbms/dfq/troubleshooting/
  - /dbms-9.0/dfq/troubleshooting/
---

{{< dbms_since "v9.0.0" >}}

When a query returns fewer rows without an error, find **the first stage where the count drops**.
Rows can be excluded during file parsing, SQL filtering or writing to the destination table for
different reasons.

{{< dbms-path "Where to compare row counts" "Source records" "READ output" "SELECT result" "Rows stored" >}}

| Symptom | Where to start |
|---|---|
| A CSV record is missing | [Records excluded during reading](#csv-rejected-row) |
| A load succeeds but the table has only some rows | [Destination errors and actual load status](#load-errors) |
| Counting messages works but reading payloads fails | [MCAP decoding](#mcap-decode-errors) |
| An image fails to open or arrives incomplete | [Fields and messages compared](#binary-errors) |
| Files work individually but the list fails | [Diagnostics for the second file](#multi-errors) |
| HTTPS, S3 or FTP access fails | [Remote source diagnostics](#remote-read-errors) |
| Unsure about format or platform support | [Support matrix](#support-matrix) and [runtime environment](#execution-environment) |

## Why five CSV records became four rows {#csv-rejected-row}

Save the [sensor input file](/assets/dbms-9.0/dfq/validation/sensors.csv) as `/srv/dfq/sensors.csv`
on the server. Read the ID as an integer for the five records after the header. Line 4 of the file
is `abc,bad`.

```csv
label,id
ok,1
longer,2
abc,bad
ok,1
z,3
```

<figure class="dbms-figure">
<figcaption>Why did only two of five records pass validation?</figcaption>
<div class="flow-frame">
<svg role="img" aria-label="One of the five records was rejected while reading, and two more failed target checks. Two passed." viewBox="0 0 760 221" xmlns="http://www.w3.org/2000/svg">
<title>Two validation stages for five CSV records</title>
<g stroke="var(--line)" fill="var(--wash)">
<rect x="18" y="45" width="146" height="63" rx="8"/>
<rect x="275" y="45" width="178" height="63" rx="8"/>
</g>
<rect x="567" y="45" width="174" height="63" rx="8" fill="var(--tint)"/>
<text x="91" y="29" class="flow-label">Sensor CSV</text>
<text x="364" y="29" class="flow-label">READ output</text>
<text x="654" y="29" class="flow-label">Passed target checks</text>
<text x="91" y="72">5 records</text>
<text x="91" y="93" class="flow-detail">Excludes header</text>
<text x="364" y="72">4 rows read</text>
<text x="364" y="93" class="flow-detail">ID 1, 2, 1, 3</text>
<text x="654" y="72">2 valid rows</text>
<text x="654" y="93" class="flow-detail">ID 1, 3</text>
<g stroke="var(--a)" stroke-width="2" fill="none"><path d="M164 76 H274 m-8 -6 8 6 -8 6 M453 76 H566 m-8 -6 8 6 -8 6"/></g>
<g stroke="var(--c)" stroke-width="2" fill="none"><path d="M219 76 V141 m-6 -8 6 8 6 -8 M510 76 V141 m-6 -8 6 8 6 -8"/></g>
<g fill="var(--sand)"><rect x="97" y="144" width="244" height="61" rx="7"/><rect x="368" y="144" width="284" height="61" rx="7"/></g>
<text x="219" y="168">1 read error</text>
<text x="219" y="190" class="flow-detail">Line 4 · invalid number</text>
<text x="510" y="168">2 target errors</text>
<text x="510" y="190" class="flow-detail">Line 3 · too long, line 5 · duplicate ID</text>
</svg>
</div>
<div class="flow-compact">
<div><strong>5 records</strong><br>Excludes header</div>
<div><strong>4 rows read</strong><br>Exclude the number conversion error on line 4.</div>
<div><strong>2 rows passed target checks</strong><br>Exclude the long field on line 3 and duplicate key on line 5.</div>
</div>
<p>ID is the target’s primary key. LABEL holds up to 4 bytes. VALIDATE does not save even the two rows that passed.</p>
</figure>

### Compare rows read with distinct keys {#compare-rows-read-with-distinct-keys}

```sql
SELECT COUNT(*) AS n, COUNT(DISTINCT id) AS keys_seen
FROM READ('/srv/dfq/sensors.csv','format=csv','header=true',
          'auto_detect=false','type.id=LONG','type.label=VARCHAR',
          'on_error=skip');
```

The result has **4 rows and 3 distinct IDs**. Reading skipped one record whose ID could not be
parsed as LONG. The valid IDs are 1, 2, 1 and 3. Both rows with the same ID appear. For your own
files, also check `header`, `skip`, `comment` and the SQL `WHERE` and `LIMIT` clauses.

### Locate rejected records with the same settings {#locate-rejected-records-with-the-same-settings}

```sql
SELECT "ROW", START_LINE, COLUMN_NAME, CODE
FROM READ('/srv/dfq/sensors.csv','format=csv','header=true',
          'auto_detect=false','type.id=LONG','type.label=VARCHAR',
          'mode=inspect','view=rejects')
ORDER BY "ROW";
```

| ROW | START_LINE | COLUMN_NAME | CODE |
|---:|---:|---|---|
| 2 | 4 | id | CORRUPT_DATA |

`ROW` is the data record’s zero-based position. In a text editor, use the one-based `START_LINE`
to find `bad` on line 4. Quoted fields can span several lines, so never infer a line number from
a record position.

The second query **reads the source again**. The result can change if the file changes between
queries. Use the same file version, header settings, delimiter and column types. Even `on_error=skip`
cannot skip damage such as an unclosed quote when record boundaries are unclear.

### Will all four rows read from the file be stored? {#will-all-four-rows-read-from-the-file-be-stored}

If the destination is `ID LONG PRIMARY KEY, LABEL VARCHAR(4)`, the 6-character value `longer` and
the second occurrence of ID 1 are also rejected. Apply [VALIDATE COPY](/dbms/ingestion/validate-load/#validate)
to the same input to distinguish the following cases.

| Check | Result | Rejection reason |
|---|---|---|
| `READ` with `view=rejects` | 1 read failure | `CORRUPT_DATA` on line 4 |
| `VALIDATE` read diagnostics | `READ_REJECTED=1` | `INVALID_NUMBER` on the same line 4 |
| `VALIDATE` destination diagnostics | `TARGET_REJECTED=2` | 1 length violation and 1 duplicate key |
| Valid rows in `VALIDATE` | `VALID_ROWS=2` | 0 rows stored because this only validates the data |

The first two entries are different diagnostics for **the same record**. If nothing has been inserted
yet, [load the valid rows first](/dbms/ingestion/validate-load/#load). If some rows have
already been stored, start by [rechecking the corrected rows](/dbms/ingestion/validate-load/#retry).

## Look up an error by name {#read-diagnostics}

Record the file, stage, target (`target`) and row number from the diagnostic. Reading everything
as VARCHAR to avoid conversion errors may cause numeric comparisons to use string ordering. Check
the expected source types first.

| Symptom or error | What to check and how to resolve |
|---|---|
| ACCESS_DENIED | Check the executing user and the directory or remote endpoint grants in the catalog. |
| STAGE · ACCESS_DENIED / STAGE_CHANGED | Check the [owner and effective grants](/dbms/files/stage/operations/#errors). Prepare the statement again if the name was reused. |
| IO_ERROR | Check the server OS permissions, the server path, and whether it is a regular file |
| UNSUPPORTED_FORMAT | Verify the actual format and reader support. Specify format explicitly to diagnose the issue. |
| UNSUPPORTED_ENCODING | Check the source encoding. Convert unsupported inputs, such as those with a UTF-32 BOM, before loading. |
| INVALID_OPTION | Check option spelling, case, allowed modes and values, and repeated options. |
| OPTION_CONFLICT | Check for mixed positional, source and sources arguments or settings already fixed by the profile. |
| UNKNOWN_TARGET | Check that the target name matches the exact output of `mode=list` |
| ROW_NOT_FOUND | Check that the parent row selected by `row` exists. Positions are counted before WHERE and sorting. |
| SCHEMA_UNAVAILABLE | Check for an empty input, an insufficient sample, or the target selection. Supply an explicit schema or a larger sample |
| SCHEMA_CHANGED / SCHEMA_MISMATCH | Check file structures, types and selected targets across files, then prepare the statement again. |
| NATIVE_VALUE_UNREPRESENTABLE | Check native output limits including reserved NULL values, length, dtype and NUL handling. |
| FIELD_NOT_FOUND / MISSING_VALUE | Check the original path, output alias, missing fields and array positions. |
| CORRUPT_DATA | Check source record boundaries, compression, CRC and format structure. Treat corruption as an error even if no rows arrive. |
| LIMIT_EXCEEDED | Check record, column, decompression and working limits. Use chunks and select fields. |
| SOURCE_CHANGED / MAPPING_CHANGED | Compare the retrieval token with the current source and interpretation settings. |
| SNAPSHOT_UNAVAILABLE | Check the lifetime and permissions of the server, database, context and source address. |
| CANCELED | Query cancellation or disconnection interrupted the read. Discard partial results. |

See [READ error codes](/dbms/reference/error-codes/#read-error-codes) for the meaning of each code.

## MCAP counts and message body errors {#mcap-decode-errors}

**A message count alone cannot establish that every payload is valid.** In the [aggregation exercise](/dbms/files/read/formats/mcap/#count-messages), `invalid-length.mcap`
contains one message whose array has 4 bytes but whose declared length is 8. Run each statement
separately.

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

Run `06-errors.sql` in the [binary exercise](/dbms/files/read/#binary-lab) one statement
at a time. Both return `ERR-02848`. The first requests an entire Parquet LIST. In the second, the
second message has 4,000 elements, exceeding the maximum of 16.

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
| `NATIVE_VALUE_UNREPRESENTABLE` | Select a subfield whose bytes can be recovered independently, or omit the type. |
| `LIMIT_EXCEEDED` | Use `DOUBLE[4000]` in this example. For BINARY, check [value and reader limits](/dbms/files/read/operations/#binary-size). |
| JPEG or PNG fails to open | Use the [SDK](/dbms/files/read/clients/#save-images) to save only the `data` bytes. Check for an unwanted CDR header or hexadecimal string. |
| No attachments | Check the [camera topic](/dbms/files/read/formats/mcap/#mcap-images) as well. |
| `sensor_msgs/msg/Image` | These are raw pixels. Use `width`, `height`, `encoding` and `step` to interpret rows and color channels. |
| Video does not play | For H.264 messages, check frame order, codec and container. |
| Incomplete data | Compare SDK length with `LENGTH` and attachment `SIZE`. Inspect the source for invalid CDR lengths. |

## When one file in a list fails {#multi-errors}

`source[2]` identifies the second file in the input list. In the [practice environment](/dbms/files/read/remote-read/#multi-lab),
run the following three statements in `multi-errors.sql` separately.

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
| `UNSUPPORTED_FORMAT` · `source[2] format parquet is incompatible with csv` | [Read CSV and Parquet separately and combine with UNION ALL](/dbms/files/read/remote-read/#https-union). |
| `UNSUPPORTED_FORMAT` · `source[2] format unknown or ambiguous` | Inspect the second object. Specify `format=` only after confirming that all objects have the same format. |
| `CORRUPT_DATA` | `format=parquet` does not convert files. Replace the corrupt second object. |

For `INVALID_OPTION`, check for mixed schemes or duplicate paths. For `OPTION_CONFLICT`, check
for repeated `sources=` options. For `SCHEMA_UNAVAILABLE`, review the [format rules](/dbms/files/read/multiple-files/#format-rules).

For `ACCESS_DENIED`, check [privileges for each address and credential source](/dbms/files/read/operations/#list-privileges).
If `IO_ERROR` appears with HTTP 404, check that the file exists at that path. Reading the files
one at a time with the same options helps isolate the cause.

## Support matrix {#support-matrix}

| Format | Main targets | Arrays and nesting | Key constraints |
|---|---|---|---|
| CSV/TSV | rows | String cells are not structured automatically | Encoding, types and record size limits |
| JSON/JSONL | rows/document | Objects and arrays | Distinguish records from physical lines and parent rows |
| Parquet | rows | STRUCT/LIST/MAP | Several files require an identical declared schema |
| NPY/NPZ | rows / arrays | dtype and shape | Rows on the first axis, NPZ member selection |
| MCAP | messages/topics/schemas/attachments/metadata | Decode supported payloads | Coverage varies by message codec and sensor type |
| HDF5 | dataset/group | dtype, shape, compound | External links, VDS and plugins are unsupported |
| LeRobot | steps/episodes/tasks/media | Arrays and media references | One v2.1/v3.0 root, no media decoding |

DFQ is a Standard Edition feature. It does not provide distributed file reading in Cluster Edition.
Use `HELP READ` to look up the syntax, then check [available targets and operations](/dbms/files/read/inspect/#inspect-by-task)
on the actual server. Having the Arrow library installed does not provide a standalone Arrow file
reader. YAML, ROS bag and Zarr are outside the formats in the table.

Use on_error=skip only with supported readers to recover from errors in complete records. Parquet
and LeRobot do not allow skip. I/O errors, resource failures, cancellation and corruption that
prevents boundary recovery stop the query.

Run the intentional failures in the [format guides](/dbms/files/read/formats/) separately
from the successful examples.

## Execution environment {#execution-environment}

Use a Standard Edition package that includes the readers you need on Linux x86-64 and ARM64, macOS
x86-64 and ARM64, or Windows UCRT64. Parquet, LeRobot and HDF5 require packages with the respective
reader enabled. Do not assume the same file or distributed execution support in Cluster Edition.
On Windows, use an absolute path on the server with a drive letter. Check codec, plugin and media
support by format as well as by platform.

On Linux, the Parquet package targets glibc 2.17 or later, and the HDF5 package glibc 2.27 or later.
On macOS both target 11.0 or later. Check whether the installed package includes the reader you need.

## Troubleshoot remote READ errors {#remote-read-errors}

| Symptom | What to check and do |
|---|---|
| `INVALID_OPTION` or option conflict | Check the URI scheme, `source=` syntax and protocol options. For example, remove `source.ftp.tls=none` from `ftps://`. |
| `ACCESS_DENIED` | Check the actual scheme, host, port and credential source for the executing user. Also check the resolved S3 address, the user querying the VIEW, the redirect destination and recent REVOKE operations. |
| A missing AWS region, profile, or key, or a .netrc misconfiguration | Check the server's files, environment variables and key pairs, temporary tokens, and the machine entry for the target FTP host. Do not mix keys from different sources. |
| HTTP 403 or an expired presigned URL | Check access permissions, the signing region and the server clock. Obtain a new URL after expiration. |
| HTTP 404 | Check the file path, the bucket and object key, the percent-encoding, and the actual endpoint. |
| An HTTPS or FTPS certificate error | Check the trusted CA and the name and validity period of the server certificate. |
| `SOURCE_CHANGED` | Compare the expected SHA-256 with the remote source. To read a new source, check its revision again and use that revision. |
| `LIMIT_EXCEEDED` or `IO_ERROR` | Check total source file size, the limit per SQL statement and write permissions and free space under DBS_PATH. Check for interrupted transfers or incomplete responses too. |

The practice service generates `/tmp/dfq-read-lab/sql/errors.sql` to compare missing files, invalid
TLS options and CA files, revision mismatches and invalid S3 options. Verify successful queries
first, then run each SQL error example separately.

<a id="dfe--copy"></a>

## When the output file cannot be created {#when-the-output-file-cannot-be-created}

READ supports 10 input formats and COPY supports 8 output formats. MCAP and LeRobot are input-only.
To check for output path conflicts or verify upload completion, see [Troubleshoot exports](/dbms/files/export/troubleshooting/).

## Correct rejected rows {#load-errors}

[Validate loads and retry corrected files](/dbms/ingestion/validate-load/) · [V$INSERT_ERRORS](/dbms/reference/system-catalog/virtual-table-full/#insert-errors)

Check diagnostics for `VALIDATE` and `ON ERROR IGNORE` on the **same physical connection**. First
inspect the execution ID, destination table, `STATUS` and `APPLY_STATUS` in the session’s [V$INSERT_RESULT](/dbms/reference/system-catalog/virtual-table-full/#vinsert-result).
An ordinary load can leave the previous validation results in place. If some rows were stored before
an interruption, compare the destination keys and retry only the remaining rows.

Use SOURCE and START_LINE to locate the file and starting line. One record can span several lines.
If joins, sorting or aggregation obscure the original position, check SELECT_ROW and the key.

| REASON | Action |
|---|---|
| EMPTY_UNSUPPORTED | Use a new TRANSACTION table or convert missing data |
| NOT_NULL_VIOLATION | Check required values and NULL options |
| INVALID_NUMBER, OUT_OF_RANGE | Check numeric format, range and reserved values |
| VALUE_TOO_LONG | Check the UTF-8 length in bytes. Error collection rejects oversized values without truncation. |
| COLUMN_COUNT_MISMATCH | Check delimiters, quotes and missing fields |
| INVALID_DATETIME, INVALID_IP, INVALID_JSON | Correct the date, IP or JSON format |
| DUPLICATE_KEY | TARGET identifies an existing key. INPUT identifies a key in an earlier accepted input row. |
| TAG_LIMIT_VIOLATION, TAG_NOT_FOUND | Check bounds and registration requirements |

```sql
SELECT SELECT_ROW, COLUMN_NAME, DUPLICATE_SOURCE, CONFLICT_SELECT_ROW
FROM V$INSERT_ERRORS
WHERE REASON = 'DUPLICATE_KEY'
ORDER BY ERROR_NO;
```

Duplicate checks retain accepted keys in memory.
Check `MAX_QPX_MEM` and account for cross-file duplicates if you split the load.
